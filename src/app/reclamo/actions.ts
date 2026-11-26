"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { MAX_PHOTOS } from "@/lib/constants";
import { getClaim, uploadFiles } from "@/lib/data";
import { isWaUsername, normalizePhone } from "@/lib/format";
import { notifyAssigned, notifyNewClaim } from "@/lib/notify";
import { db } from "@/lib/supabase/admin";
import { getWarranty } from "@/lib/warranty";
import { logEvent } from "@/lib/workflow";

export type FormState = { error?: string };

const schema = z.object({
  unit_id: z.uuid({ error: "Seleccione su apartamento." }),
  discipline_id: z.string({ error: "Indique qué tipo de problema es." }).min(1, "Indique qué tipo de problema es."),
  reporter_name: z.string().trim().min(3, "Escriba su nombre completo.").max(120),
  reporter_phone: z
    .string()
    .trim()
    .refine(
      (v) => isWaUsername(v) || normalizePhone(v).length >= 10,
      "Escriba un teléfono válido (con código de área) o su usuario de WhatsApp (@usuario).",
    ),
  reporter_email: z.union([z.literal(""), z.email("El correo no parece válido.")]).optional(),
  area: z.string().max(80).optional(),
  description: z.string().trim().min(10, "Describa el problema con un poco más de detalle.").max(2000),
  availability: z.string().max(120).optional(),
  urgente: z.string().optional(),
  source: z.string().max(20).optional(),
});

export async function createClaim(_prev: FormState, formData: FormData): Promise<FormState> {
  // Trampa para bots: campo invisible que una persona nunca llena.
  if (formData.get("website")) return { error: "No se pudo enviar." };

  const raw = Object.fromEntries(["unit_id", "discipline_id", "reporter_name", "reporter_phone", "reporter_email", "area", "description", "availability", "urgente", "source"].map((k) => [k, formData.get(k) ?? undefined]));
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Revise los datos del formulario." };
  const v = parsed.data;

  const phone = normalizePhone(v.reporter_phone);

  // Freno básico contra envíos repetidos.
  const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
  const { count } = await db().from("claims").select("id", { count: "exact", head: true }).eq("reporter_phone", phone).gte("created_at", hourAgo);
  if ((count ?? 0) >= 8) return { error: "Ha enviado muchos reclamos en poco tiempo. Intente más tarde o escriba a la administración." };

  const [{ data: unit }, { data: disc }] = await Promise.all([
    db().from("units").select("id,code,delivered_at").eq("id", v.unit_id).maybeSingle(),
    db().from("disciplines").select("id,name,warranty_months,contractor_id,auto_dispatch,active").eq("id", v.discipline_id).maybeSingle(),
  ]);
  if (!unit) return { error: "Seleccione su apartamento." };
  if (!disc || !disc.active) return { error: "Indique qué tipo de problema es." };

  const warranty = getWarranty(unit.delivered_at, disc.warranty_months, new Date());
  const autoDispatch = disc.auto_dispatch && disc.contractor_id && warranty.state === "vigente";

  const files = formData
    .getAll("fotos")
    .filter((f): f is File => f instanceof File && f.size > 0 && f.type.startsWith("image/") && f.size <= 8_000_000)
    .slice(0, MAX_PHOTOS);

  const { data: claim, error } = await db()
    .from("claims")
    .insert({
      unit_id: unit.id,
      discipline_id: disc.id,
      contractor_id: autoDispatch ? disc.contractor_id : null,
      status: autoDispatch ? "asignado" : "nuevo",
      priority: v.urgente ? "urgente" : "normal",
      area: v.area || null,
      description: v.description,
      reporter_name: v.reporter_name,
      reporter_phone: phone,
      reporter_email: v.reporter_email ? v.reporter_email.toLowerCase() : null,
      availability: v.availability || null,
      source: v.source === "panel" ? "panel" : "formulario",
    })
    .select("id, public_token")
    .single();

  if (error || !claim) {
    console.error("[createClaim]", error);
    return { error: "No pudimos guardar el reclamo. Intente de nuevo en un momento." };
  }

  await uploadFiles(claim.id, files, "reporte", "cliente");
  await logEvent(claim.id, { type: "cliente", name: v.reporter_name }, "creado", `Reclamo recibido${files.length ? ` con ${files.length} foto(s)` : ""}`);

  if (autoDispatch) {
    const { data: contractor } = await db().from("contractors").select("name").eq("id", disc.contractor_id).single();
    await logEvent(claim.id, { type: "sistema" }, "asignado", `Enviado automáticamente a ${contractor?.name ?? "contratista"}`);
  }

  const full = await getClaim(claim.id);
  if (full) {
    after(async () => {
      await notifyNewClaim(full);
      if (autoDispatch) await notifyAssigned(full);
    });
  }

  redirect(`/seguimiento/${claim.public_token}?nuevo=1`);
}

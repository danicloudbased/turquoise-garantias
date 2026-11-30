"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { isUuid } from "@/lib/data";
import { normalizePhone } from "@/lib/format";
import { db } from "@/lib/supabase/admin";
import { syncOwnerFromPrimary } from "@/lib/unit-sync";

export type UnitMsg = { msg?: string; error?: string };

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const done = () => revalidatePath("/panel", "layout");

const unitSchema = z.object({
  id: z.uuid(),
  delivery_status: z.enum(["entregada", "por_entregar", "disponible"]),
  delivered_at: z.union([z.literal(""), z.iso.date()]),
  occupancy: z.union([z.literal(""), z.enum(["propietario", "alquiler_largo", "alquiler_corto", "vacio"])]),
  access_notes: z.string().max(1000),
  notes: z.string().max(2000),
});

/** Entrega, ocupación, llave y notas de la unidad (ficha del directorio). */
export async function saveUnitDetailsAction(_prev: UnitMsg, fd: FormData): Promise<UnitMsg> {
  await requireStaff();
  const parsed = unitSchema.safeParse({
    id: str(fd, "id"),
    delivery_status: str(fd, "delivery_status"),
    delivered_at: str(fd, "delivered_at"),
    occupancy: str(fd, "occupancy"),
    access_notes: str(fd, "access_notes"),
    notes: str(fd, "notes"),
  });
  if (!parsed.success) return { error: "Revise los datos de la unidad." };
  const v = parsed.data;
  const { error } = await db()
    .from("units")
    .update({
      delivery_status: v.delivery_status,
      delivered_at: v.delivered_at || null,
      occupancy: v.occupancy || null,
      key_in_office: fd.get("key_in_office") === "on",
      access_notes: v.access_notes || null,
      notes: v.notes || null,
    })
    .eq("id", v.id);
  if (error) return { error: error.message };
  done();
  return { msg: "Guardado." };
}

const contactSchema = z.object({
  id: z.union([z.literal(""), z.uuid()]),
  unit_id: z.uuid(),
  role: z.enum(["propietario", "copropietario", "inquilino", "administrador_renta", "emergencia"]),
  name: z.string().min(2, "Escriba el nombre del contacto.").max(160),
  phone: z.string().max(60),
  email: z.union([z.literal(""), z.email("El correo no parece válido.")]),
  language: z.enum(["es", "en", "fr", "it", "otro"]),
  notes: z.string().max(1000),
});

/** Crea o actualiza un contacto. Si se marca como principal, se copia a la unidad. */
export async function saveContactAction(_prev: UnitMsg, fd: FormData): Promise<UnitMsg> {
  await requireStaff();
  const parsed = contactSchema.safeParse({
    id: str(fd, "id"),
    unit_id: str(fd, "unit_id"),
    role: str(fd, "role"),
    name: str(fd, "name"),
    phone: str(fd, "phone"),
    email: str(fd, "email").toLowerCase(),
    language: str(fd, "language") || "es",
    notes: str(fd, "notes"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Revise los datos del contacto." };
  const v = parsed.data;
  const isPrimary = fd.get("is_primary") === "on";

  if (v.id) {
    const { data: current } = await db().from("unit_contacts").select("unit_id").eq("id", v.id).maybeSingle();
    if (!current || current.unit_id !== v.unit_id) return { error: "Este contacto no pertenece a la unidad." };
  }
  if (isPrimary) await db().from("unit_contacts").update({ is_primary: false }).eq("unit_id", v.unit_id).neq("id", v.id || "00000000-0000-0000-0000-000000000000");

  const row = {
    unit_id: v.unit_id,
    role: v.role,
    name: v.name,
    phone: normalizePhone(v.phone) || null,
    email: v.email || null,
    language: v.language,
    is_primary: isPrimary,
    notes: v.notes || null,
  };
  const { error } = v.id ? await db().from("unit_contacts").update(row).eq("id", v.id) : await db().from("unit_contacts").insert(row);
  if (error) return { error: error.message };

  await syncOwnerFromPrimary(v.unit_id);
  done();
  return { msg: v.id ? "Contacto actualizado." : "Contacto agregado." };
}

export async function deleteContactAction(fd: FormData) {
  await requireStaff();
  const id = str(fd, "id");
  if (!isUuid(id)) return;
  const { data: c } = await db().from("unit_contacts").select("unit_id").eq("id", id).maybeSingle();
  if (!c) return;
  await db().from("unit_contacts").delete().eq("id", id);
  await syncOwnerFromPrimary(c.unit_id);
  done();
}

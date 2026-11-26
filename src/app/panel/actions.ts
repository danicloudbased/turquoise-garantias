"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireStaff } from "@/lib/auth";
import { getClaim } from "@/lib/data";
import { localInputToISO, normalizePhone } from "@/lib/format";
import { notifyAssigned, sendEmail } from "@/lib/notify";
import { db } from "@/lib/supabase/admin";
import type { ClaimStatus, Priority } from "@/lib/types";
import { assignClaim, changeStatus, logEvent, type ActorRef } from "@/lib/workflow";

async function admin(): Promise<ActorRef> {
  const u = await requireStaff();
  return { type: "admin", name: u.name };
}
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const done = () => revalidatePath("/panel", "layout");

export type Msg = { msg?: string; error?: string };

// ─── Reclamos ───────────────────────────────────────────────────────

export async function assignAction(fd: FormData) {
  const actor = await admin();
  await assignClaim(str(fd, "claim_id"), str(fd, "contractor_id"), actor);
  done();
}

const STATUSES: ClaimStatus[] = ["nuevo", "asignado", "visita_programada", "en_proceso", "resuelto", "cerrado", "no_procede"];

export async function statusAction(fd: FormData) {
  const actor = await admin();
  const status = str(fd, "status") as ClaimStatus;
  if (!STATUSES.includes(status)) throw new Error("Estado inválido");
  const visit = str(fd, "visit_at");
  if (status === "visita_programada" && !visit) throw new Error("Indique la fecha y hora de la visita");
  await changeStatus(str(fd, "claim_id"), status, actor, {
    visitAt: visit ? localInputToISO(visit) : null,
    note: str(fd, "note") || null,
    reason: str(fd, "reason") || null,
  });
  done();
}

export async function noteAction(fd: FormData) {
  const actor = await admin();
  const note = str(fd, "note");
  if (!note) return;
  await logEvent(str(fd, "claim_id"), actor, "nota", note, fd.get("public") === "on");
  done();
}

export async function updateClaimAction(fd: FormData) {
  const actor = await admin();
  const id = str(fd, "claim_id");
  const before = await getClaim(id);
  if (!before) throw new Error("Reclamo no encontrado");
  const discipline_id = str(fd, "discipline_id") || before.discipline_id;
  const priority = (str(fd, "priority") || before.priority) as Priority;
  await db().from("claims").update({ discipline_id, priority }).eq("id", id);
  const changes: string[] = [];
  if (discipline_id !== before.discipline_id) {
    const { data: d } = await db().from("disciplines").select("name").eq("id", discipline_id).single();
    changes.push(`tipo cambiado a "${d?.name ?? discipline_id}" (antes "${before.discipline.name}")`);
  }
  if (priority !== before.priority) changes.push(`prioridad ${priority}`);
  if (changes.length) await logEvent(id, actor, "nota", `Ajuste: ${changes.join(", ")}`, false);
  done();
}

export async function resendContractorAction(fd: FormData) {
  await admin();
  const c = await getClaim(str(fd, "claim_id"));
  if (c?.contractor) after(() => notifyAssigned(c));
  done();
}

// ─── Contratistas y disciplinas ─────────────────────────────────────

export async function saveContractorAction(fd: FormData) {
  await admin();
  const id = str(fd, "id");
  const row = {
    name: str(fd, "name"),
    contact_name: str(fd, "contact_name") || null,
    phone: normalizePhone(str(fd, "phone")) || null,
    email: str(fd, "email").toLowerCase() || null,
    notes: str(fd, "notes") || null,
    // El formulario de edición manda "off" oculto + "on" si la casilla está marcada.
    active: fd.has("active") ? fd.getAll("active").includes("on") : true,
  };
  if (!row.name) throw new Error("El nombre es obligatorio");
  if (id) await db().from("contractors").update(row).eq("id", id);
  else await db().from("contractors").insert(row);
  done();
}

export async function regenerateTokenAction(fd: FormData) {
  await admin();
  await db().from("contractors").update({ access_token: crypto.randomUUID() }).eq("id", str(fd, "id"));
  done();
}

export async function saveDisciplineAction(fd: FormData) {
  await admin();
  await db()
    .from("disciplines")
    .update({
      contractor_id: str(fd, "contractor_id") || null,
      warranty_months: Math.max(0, Math.min(240, Number(str(fd, "warranty_months")) || 0)),
      auto_dispatch: fd.get("auto_dispatch") === "on",
      active: fd.get("active") === "on",
    })
    .eq("id", str(fd, "id"));
  done();
}

// ─── Unidades ───────────────────────────────────────────────────────

/** Acepta 15/01/2026, 2026-01-15, 15-01-26. Si es ambiguo asume día/mes (formato RD). */
function parseDate(v: string): string | null {
  const s = v.trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) {
    let [a, b] = [Number(m[1]), Number(m[2])];
    if (b > 12 && a <= 12) [a, b] = [b, a]; // venía mes/día
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    if (a < 1 || a > 31 || b < 1 || b > 12) return null;
    return `${y}-${String(b).padStart(2, "0")}-${String(a).padStart(2, "0")}`;
  }
  return null;
}

export async function importUnitsAction(_prev: Msg, fd: FormData): Promise<Msg> {
  await admin();
  const text = str(fd, "data");
  if (!text) return { error: "Pegue las filas desde Excel." };
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const sep = lines[0].includes("\t") ? "\t" : lines[0].includes(";") ? ";" : ",";
  const parsed = lines
    .map((l) => l.split(sep).map((x) => x.trim()))
    .filter((cells) => cells[0] && !/^(unidad|apto|apartamento|c[oó]digo|unit)$/i.test(cells[0]));

  const { data: existing } = await db().from("units").select("*");
  const byCode = new Map((existing || []).map((u) => [String(u.code).toUpperCase(), u]));

  let badDates = 0;
  const rows = parsed.map(([code, owner, phone, email, date]) => {
    const prev = byCode.get(code.toUpperCase());
    const delivered = date ? parseDate(date) : null;
    if (date && !delivered) badDates++;
    return {
      code: prev?.code ?? code.toUpperCase(),
      owner_name: owner || prev?.owner_name || null,
      owner_phone: phone ? normalizePhone(phone) : prev?.owner_phone || null,
      owner_email: email ? email.toLowerCase() : prev?.owner_email || null,
      delivered_at: delivered || prev?.delivered_at || null,
    };
  });
  // Quitar duplicados dentro de lo pegado (gana la última fila)
  const unique = [...new Map(rows.map((r) => [r.code, r])).values()];
  const { error } = await db().from("units").upsert(unique, { onConflict: "code" });
  if (error) return { error: error.message };
  done();
  const nuevos = unique.filter((r) => !byCode.has(r.code)).length;
  return { msg: `Listo: ${nuevos} nueva(s), ${unique.length - nuevos} actualizada(s).${badDates ? ` ⚠️ ${badDates} fecha(s) no se entendieron.` : ""}` };
}

export async function saveUnitAction(fd: FormData) {
  await admin();
  const date = str(fd, "delivered_at");
  await db()
    .from("units")
    .update({
      owner_name: str(fd, "owner_name") || null,
      owner_phone: normalizePhone(str(fd, "owner_phone")) || null,
      owner_email: str(fd, "owner_email").toLowerCase() || null,
      delivered_at: date || null,
      notes: str(fd, "notes") || null,
    })
    .eq("id", str(fd, "id"));
  done();
}

// ─── Equipo y correo ────────────────────────────────────────────────

export async function addStaffAction(_prev: Msg, fd: FormData): Promise<Msg> {
  await admin();
  const email = str(fd, "email").toLowerCase();
  const name = str(fd, "name");
  const password = str(fd, "password");
  if (!email.includes("@")) return { error: "Correo inválido." };
  if (password && password.length < 8) return { error: "La contraseña debe tener al menos 8 caracteres." };

  let note = "";
  if (password) {
    const { error } = await db().auth.admin.createUser({ email, password, email_confirm: true });
    if (error && !/already|registered|exists/i.test(error.message)) return { error: error.message };
    if (error) note = " (el usuario ya existía: conserva su contraseña)";
  }
  const { error } = await db().from("staff").upsert({ email, name: name || null, active: true });
  if (error) return { error: error.message };
  done();
  return { msg: `Acceso dado a ${email}${note}.` };
}

export async function toggleStaffAction(fd: FormData) {
  const me = await requireStaff();
  const email = str(fd, "email");
  if (email === me.email) throw new Error("No puede desactivarse a sí mismo");
  await db().from("staff").update({ active: fd.get("active") === "true" }).eq("email", email);
  done();
}

export async function testEmailAction(_prev: Msg): Promise<Msg> {
  const me = await requireStaff();
  const r = await sendEmail(me.email, "Prueba de correo · Garantías", "<p>✅ Los correos automáticos funcionan.</p>");
  return r.ok ? { msg: `Correo de prueba enviado a ${me.email}.` } : { error: `No se pudo enviar: ${r.skipped}` };
}

import "server-only";
import { after } from "next/server";
import { getClaim } from "./data";
import { fmtDateTime } from "./format";
import { notifyAssigned, notifyClientStatus } from "./notify";
import { db } from "./supabase/admin";
import type { Actor, ClaimStatus } from "./types";

export interface ActorRef {
  type: Actor;
  name?: string | null;
}

export async function logEvent(
  claimId: string,
  actor: ActorRef,
  type: string,
  message: string | null,
  isPublic = true,
) {
  await db().from("claim_events").insert({
    claim_id: claimId,
    actor: actor.type,
    actor_name: actor.name ?? null,
    type,
    message,
    public: isPublic,
  });
}

/** Asigna (o reasigna) el contratista y lo notifica. */
export async function assignClaim(claimId: string, contractorId: string, actor: ActorRef) {
  const { data: contractor } = await db().from("contractors").select("id,name").eq("id", contractorId).single();
  if (!contractor) throw new Error("Contratista no encontrado");
  const { error } = await db()
    .from("claims")
    .update({ contractor_id: contractorId, status: "asignado", visit_at: null, last_reminder_at: null })
    .eq("id", claimId);
  if (error) throw new Error(error.message);
  await logEvent(claimId, actor, "asignado", `Enviado a ${contractor.name}`);
  const c = await getClaim(claimId);
  if (c) after(() => notifyAssigned(c));
}

/** Cambia el estado, registra el historial y avisa al cliente cuando corresponde. */
export async function changeStatus(
  claimId: string,
  status: ClaimStatus,
  actor: ActorRef,
  opts: { visitAt?: string | null; note?: string | null; reason?: string | null; rating?: number | null } = {},
) {
  const patch: Record<string, unknown> = { status };
  let message = "";
  switch (status) {
    case "visita_programada":
      patch.visit_at = opts.visitAt ?? null;
      message = `Visita programada: ${fmtDateTime(opts.visitAt)}`;
      break;
    case "en_proceso":
      message = "Reparación en curso";
      break;
    case "resuelto":
      patch.resolution_note = opts.note || null;
      message = `Reportado como resuelto${opts.note ? `: ${opts.note}` : ""}`;
      break;
    case "cerrado":
      if (opts.rating) patch.client_rating = opts.rating;
      message = actor.type === "cliente" ? "El cliente confirmó que quedó resuelto" : actor.type === "sistema" ? "Cerrado automáticamente (sin respuesta del cliente)" : "Cerrado por la administración";
      break;
    case "no_procede":
      patch.rejection_reason = opts.reason || null;
      message = `No procede${opts.reason ? `: ${opts.reason}` : ""}`;
      break;
    case "nuevo":
      patch.contractor_id = null;
      message = "Devuelto a la administración";
      break;
    case "asignado":
      patch.visit_at = null;
      message = "Devuelto al contratista";
      break;
  }
  const { error } = await db().from("claims").update(patch).eq("id", claimId);
  if (error) throw new Error(error.message);
  await logEvent(claimId, actor, "estado", message);
  const c = await getClaim(claimId);
  if (c) after(() => notifyClientStatus(c));
  return c;
}

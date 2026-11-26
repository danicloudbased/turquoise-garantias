"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getClaim, getContractorByToken, uploadFiles } from "@/lib/data";
import { localInputToISO } from "@/lib/format";
import { notifyContractorFlag } from "@/lib/notify";
import { changeStatus, logEvent } from "@/lib/workflow";

const WORKING = ["asignado", "visita_programada", "en_proceso"];

/** Valida que el token sea de un contratista activo y que el reclamo sea suyo. */
async function guard(token: string, fd: FormData) {
  const contractor = await getContractorByToken(token);
  if (!contractor) throw new Error("Enlace no válido");
  const claim = await getClaim(String(fd.get("claim_id") || ""));
  if (!claim || claim.contractor_id !== contractor.id) throw new Error("Este reclamo no está asignado a su empresa");
  return { contractor, claim, actor: { type: "contratista" as const, name: contractor.contact_name || contractor.name } };
}

export async function scheduleVisit(token: string, fd: FormData) {
  const { claim, actor } = await guard(token, fd);
  const v = String(fd.get("visit_at") || "");
  if (!v || !WORKING.includes(claim.status)) return;
  await changeStatus(claim.id, "visita_programada", actor, { visitAt: localInputToISO(v) });
  revalidatePath(`/contratista/${token}`);
}

export async function startWork(token: string, fd: FormData) {
  const { claim, actor } = await guard(token, fd);
  if (!WORKING.includes(claim.status)) return;
  await changeStatus(claim.id, "en_proceso", actor);
  revalidatePath(`/contratista/${token}`);
}

export async function resolveClaim(token: string, fd: FormData) {
  const { claim, actor } = await guard(token, fd);
  if (!WORKING.includes(claim.status)) return;
  const files = fd.getAll("evidencia").filter((f): f is File => f instanceof File && f.size > 0 && f.type.startsWith("image/")).slice(0, 6);
  await uploadFiles(claim.id, files, "evidencia", "contratista");
  const note = String(fd.get("note") || "").trim().slice(0, 1000);
  await changeStatus(claim.id, "resuelto", actor, { note: note || null });
  revalidatePath(`/contratista/${token}`);
}

export async function flagClaim(token: string, fd: FormData) {
  const { claim, actor } = await guard(token, fd);
  const note = String(fd.get("note") || "").trim().slice(0, 1000);
  if (!note) return;
  await logEvent(claim.id, actor, "objecion", `El contratista indica que no corresponde a garantía: ${note}`, false);
  const c = await getClaim(claim.id);
  if (c) after(() => notifyContractorFlag(c, note));
  revalidatePath(`/contratista/${token}`);
}

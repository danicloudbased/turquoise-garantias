"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { getClaimByToken } from "@/lib/data";
import { notifyReopened } from "@/lib/notify";
import { db } from "@/lib/supabase/admin";
import { changeStatus, logEvent } from "@/lib/workflow";

/** Se puede reabrir si está "resuelto", o si se cerró hace menos de 15 días. */
function canReopen(c: { status: string; closed_at: string | null }) {
  if (c.status === "resuelto") return true;
  return c.status === "cerrado" && !!c.closed_at && Date.now() - new Date(c.closed_at).getTime() < 15 * 86_400_000;
}

export async function confirmResolved(token: string, formData: FormData) {
  const c = await getClaimByToken(token);
  if (!c || c.status !== "resuelto") redirect(`/seguimiento/${token}`);
  const rating = Number(formData.get("rating")) || null;
  await changeStatus(c.id, "cerrado", { type: "cliente", name: c.reporter_name }, { rating: rating && rating >= 1 && rating <= 5 ? rating : null });
  redirect(`/seguimiento/${token}?gracias=1`);
}

export async function reopenClaim(token: string, formData: FormData) {
  const c = await getClaimByToken(token);
  if (!c || !canReopen(c)) redirect(`/seguimiento/${token}`);
  const reason = String(formData.get("reason") || "").trim().slice(0, 1000) || "El problema sigue.";

  await db()
    .from("claims")
    .update({ status: c.contractor_id ? "asignado" : "nuevo", reopen_count: c.reopen_count + 1, visit_at: null, last_reminder_at: null })
    .eq("id", c.id);
  await logEvent(c.id, { type: "cliente", name: c.reporter_name }, "reabierto", `El cliente indica que sigue el problema: ${reason}`);

  const updated = await getClaimByToken(token);
  if (updated) after(() => notifyReopened(updated, reason));
  redirect(`/seguimiento/${token}?reabierto=1`);
}

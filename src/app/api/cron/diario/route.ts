import { NextResponse, type NextRequest } from "next/server";
import { AUTO_CLOSE_DAYS, OPEN_STATUSES } from "@/lib/constants";
import { listClaims } from "@/lib/data";
import { notifyClientStatus, sendAdminDigest, sendContractorReminder } from "@/lib/notify";
import { getSla } from "@/lib/sla";
import { db } from "@/lib/supabase/admin";
import type { ClaimFull } from "@/lib/types";
import { logEvent } from "@/lib/workflow";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/**
 * Tarea diaria (Vercel Cron, lunes a sábado 8:00 a.m. RD):
 *  1. Cierra los "resueltos" sin respuesta del cliente en 5 días.
 *  2. Envía a cada contratista la lista de sus reclamos vencidos.
 *  3. Envía a la administración el resumen del día.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const now = new Date();
  const result = { autoClosed: 0, remindersSent: 0, contractorsReminded: [] as string[], digest: false };

  // 1 ── Cierre automático
  const limit = new Date(now.getTime() - AUTO_CLOSE_DAYS * 86_400_000).toISOString();
  const { data: stale } = await db().from("claims").select("id").eq("status", "resuelto").lt("status_changed_at", limit);
  for (const { id } of stale || []) {
    await db().from("claims").update({ status: "cerrado" }).eq("id", id).eq("status", "resuelto");
    await logEvent(id, { type: "sistema" }, "estado", `Cerrado automáticamente: el cliente no respondió en ${AUTO_CLOSE_DAYS} días`);
    result.autoClosed++;
  }
  if (stale?.length) {
    const closed = await listClaims({ statuses: ["cerrado"], closedDays: 1 });
    await Promise.all(closed.filter((c) => stale.some((s) => s.id === c.id)).map((c) => notifyClientStatus(c)));
  }

  // 2 ── Recordatorios a contratistas
  const open = await listClaims({ statuses: OPEN_STATUSES });
  const overdue = open.filter((c) => getSla(c, now).level === "vencido");
  const byContractor = new Map<string, ClaimFull[]>();
  for (const c of overdue) {
    if (!c.contractor || c.status === "nuevo" || c.status === "resuelto") continue;
    byContractor.set(c.contractor.id, [...(byContractor.get(c.contractor.id) || []), c]);
  }
  for (const list of byContractor.values()) {
    const contractor = list[0].contractor!;
    const r = await sendContractorReminder(contractor, list);
    if (r.ok) {
      result.remindersSent++;
      result.contractorsReminded.push(contractor.name);
      await db().from("claims").update({ last_reminder_at: now.toISOString() }).in("id", list.map((c) => c.id));
      await db().from("claim_events").insert(
        list.map((c) => ({ claim_id: c.id, actor: "sistema", type: "recordatorio", message: `Recordatorio automático a ${contractor.name} (vencido)`, public: false })),
      );
    }
  }

  // 3 ── Resumen para la administración
  const digest = await sendAdminDigest({
    open: open.length,
    overdue,
    unassigned: open.filter((c) => c.status === "nuevo").length,
    newToday: open.filter((c) => now.getTime() - new Date(c.created_at).getTime() < 86_400_000).length,
    autoClosed: result.autoClosed,
    remindersSent: result.remindersSent,
  });
  result.digest = digest.ok;

  return NextResponse.json(result);
}

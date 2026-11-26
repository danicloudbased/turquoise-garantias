import { OPEN_STATUSES } from "./constants";
import { getSla, urgencyScore } from "./sla";
import type { ClaimFull } from "./types";

export interface Bucket {
  key: string;
  name: string;
  color?: string;
  icon?: string;
  open: number;
  overdue: number;
  closed30: number;
  avgDays: number | null;
}

export function computeStats(claims: ClaimFull[], now = new Date()) {
  const month = now.getTime() - 30 * 86_400_000;
  const open = claims.filter((c) => OPEN_STATUSES.includes(c.status));
  const overdue = open.filter((c) => getSla(c, now).level === "vencido");
  const closed30 = claims.filter((c) => c.status === "cerrado" && c.closed_at && new Date(c.closed_at).getTime() >= month);
  const closeDays = closed30.map((c) => (new Date(c.closed_at!).getTime() - new Date(c.created_at).getTime()) / 86_400_000);
  const avgClose = closeDays.length ? closeDays.reduce((a, b) => a + b, 0) / closeDays.length : null;
  const ratings = claims.filter((c) => c.client_rating).map((c) => c.client_rating!);

  const bucket = (map: Map<string, Bucket & { _d: number[] }>, key: string, init: () => Omit<Bucket, "open" | "overdue" | "closed30" | "avgDays">, c: ClaimFull) => {
    if (!map.has(key)) map.set(key, { ...init(), open: 0, overdue: 0, closed30: 0, avgDays: null, _d: [] });
    const b = map.get(key)!;
    if (OPEN_STATUSES.includes(c.status)) {
      b.open++;
      if (getSla(c, now).level === "vencido") b.overdue++;
    }
    if (c.status === "cerrado" && c.closed_at && new Date(c.closed_at).getTime() >= month) {
      b.closed30++;
      b._d.push((new Date(c.closed_at).getTime() - new Date(c.created_at).getTime()) / 86_400_000);
    }
  };

  const byDisc = new Map<string, Bucket & { _d: number[] }>();
  const byContr = new Map<string, Bucket & { _d: number[] }>();
  for (const c of claims) {
    bucket(byDisc, c.discipline.id, () => ({ key: c.discipline.id, name: c.discipline.name, color: c.discipline.color, icon: c.discipline.icon }), c);
    if (c.contractor) bucket(byContr, c.contractor.id, () => ({ key: c.contractor!.id, name: c.contractor!.name }), c);
  }
  const finish = (m: Map<string, Bucket & { _d: number[] }>) =>
    [...m.values()]
      .map(({ _d, ...b }) => ({ ...b, avgDays: _d.length ? _d.reduce((a, x) => a + x, 0) / _d.length : null }))
      .sort((a, b) => b.overdue - a.overdue || b.open - a.open);

  const attention = open
    .filter((c) => {
      const l = getSla(c, now).level;
      return l === "vencido" || l === "alerta" || (c.priority === "urgente" && c.status !== "resuelto");
    })
    .sort((a, b) => urgencyScore(b, now) - urgencyScore(a, now));

  return {
    open,
    overdue,
    unassigned: open.filter((c) => c.status === "nuevo"),
    inWork: open.filter((c) => ["asignado", "visita_programada", "en_proceso"].includes(c.status)),
    waitingClient: open.filter((c) => c.status === "resuelto"),
    closed30,
    avgClose,
    avgRating: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null,
    newToday: claims.filter((c) => now.getTime() - new Date(c.created_at).getTime() < 86_400_000),
    byDiscipline: finish(byDisc),
    byContractor: finish(byContr),
    attention,
  };
}

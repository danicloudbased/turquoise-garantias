import type { Claim } from "./types";
import { AUTO_CLOSE_DAYS } from "./constants";

/**
 * Semáforo de tiempos. Cada estado tiene un plazo para la siguiente acción.
 * Ajusta las horas aquí si la realidad del proyecto lo pide.
 */
export const SLA_HOURS = {
  nuevo:      { normal: 24,  urgente: 4,  owner: "admin",       action: "Asignar contratista" },
  asignado:   { normal: 48,  urgente: 12, owner: "contratista", action: "Programar visita" },
  en_proceso: { normal: 120, urgente: 48, owner: "contratista", action: "Terminar reparación" },
} as const;

/** Horas de gracia después de la hora de visita para que el contratista actualice. */
export const VISIT_GRACE_HOURS = { normal: 24, urgente: 12 } as const;

export type SlaLevel = "ok" | "alerta" | "vencido" | "na";
export type SlaOwner = "admin" | "contratista" | "cliente";

export interface SlaInfo {
  level: SlaLevel;
  dueAt: Date | null;
  owner: SlaOwner | null;
  action: string;
}

const H = 3_600_000;

export function getSla(c: Pick<Claim, "status" | "priority" | "status_changed_at" | "visit_at">, now = new Date()): SlaInfo {
  const start = new Date(c.status_changed_at).getTime();
  const p = c.priority;

  if (c.status === "cerrado" || c.status === "no_procede") {
    return { level: "na", dueAt: null, owner: null, action: "" };
  }

  if (c.status === "resuelto") {
    return {
      level: "ok",
      dueAt: new Date(start + AUTO_CLOSE_DAYS * 24 * H),
      owner: "cliente",
      action: "Confirmar solución",
    };
  }

  if (c.status === "visita_programada") {
    const visit = c.visit_at ? new Date(c.visit_at).getTime() : start + 48 * H;
    const due = visit + VISIT_GRACE_HOURS[p] * H;
    const n = now.getTime();
    const level: SlaLevel = n > due ? "vencido" : n > visit ? "alerta" : "ok";
    return { level, dueAt: new Date(due), owner: "contratista", action: "Actualizar después de la visita" };
  }

  const rule = SLA_HOURS[c.status];
  const total = rule[p] * H;
  const due = start + total;
  const remaining = due - now.getTime();
  const level: SlaLevel = remaining < 0 ? "vencido" : remaining < total * 0.25 ? "alerta" : "ok";
  return { level, dueAt: new Date(due), owner: rule.owner, action: rule.action };
}

export const SLA_COLORS: Record<SlaLevel, string> = {
  ok: "#22c55e",
  alerta: "#f59e0b",
  vencido: "#ef4444",
  na: "#64748b",
};

/** "Vence en 5 h" · "Vencido hace 2 días" */
export function slaLabel(s: SlaInfo, now = new Date()): string {
  if (!s.dueAt || s.level === "na") return "";
  const diff = s.dueAt.getTime() - now.getTime();
  const abs = Math.abs(diff);
  const txt = abs < H ? `${Math.max(1, Math.round(abs / 60000))} min` : abs < 48 * H ? `${Math.round(abs / H)} h` : `${Math.round(abs / (24 * H))} días`;
  return diff < 0 ? `Vencido hace ${txt}` : `Vence en ${txt}`;
}

/** Ordena: vencidos primero (más vencido arriba), luego alerta, luego urgentes, luego antigüedad. */
export function urgencyScore(c: Pick<Claim, "status" | "priority" | "status_changed_at" | "visit_at" | "created_at">, now = new Date()) {
  const s = getSla(c, now);
  const levelW = { vencido: 3, alerta: 2, ok: 1, na: 0 }[s.level];
  const overdueH = s.dueAt ? (now.getTime() - s.dueAt.getTime()) / H : 0;
  return levelW * 1e6 + (c.priority === "urgente" ? 5e5 : 0) + overdueH;
}

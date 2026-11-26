import { STATUS } from "@/lib/constants";
import { getSla, SLA_COLORS, slaLabel, type SlaInfo } from "@/lib/sla";
import type { Claim, ClaimStatus } from "@/lib/types";

export function StatusPill({ status, variant = "dark", client = false }: { status: ClaimStatus; variant?: "dark" | "light"; client?: boolean }) {
  const s = STATUS[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${variant === "light" ? "text-slate-800" : "text-white/90"}`}
      style={{ background: `${s.color}${variant === "light" ? "2a" : "22"}`, boxShadow: `inset 0 0 0 1px ${s.color}55` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
      {client ? s.client : s.label}
    </span>
  );
}

export function SlaDot({ info, pulse = true }: { info: SlaInfo; pulse?: boolean }) {
  const color = SLA_COLORS[info.level];
  return (
    <span className="relative inline-flex h-2.5 w-2.5 shrink-0">
      {pulse && info.level === "vencido" && (
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: color }} />
      )}
      <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ background: color }} />
    </span>
  );
}

export function SlaText({ claim, now }: { claim: Pick<Claim, "status" | "priority" | "status_changed_at" | "visit_at">; now?: Date }) {
  const info = getSla(claim, now);
  if (info.level === "na") return null;
  const color = SLA_COLORS[info.level];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium" style={{ color: info.level === "ok" ? undefined : color }}>
      <SlaDot info={info} />
      <span className={info.level === "ok" ? "text-white/55" : ""}>{slaLabel(info, now)}</span>
    </span>
  );
}

export function UrgentTag() {
  return <span className="rounded-md bg-red-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-300 ring-1 ring-red-400/30">Urgente</span>;
}

import { Camera, RotateCcw } from "lucide-react";
import Link from "next/link";
import { DisciplineBadge } from "@/components/DisciplineIcon";
import { SlaText, StatusPill, UrgentTag } from "@/components/Status";
import { claimCode, fmtAgo, fmtDateTime } from "@/lib/format";
import { getSla, SLA_COLORS } from "@/lib/sla";
import type { ClaimFull } from "@/lib/types";
import { getWarranty } from "@/lib/warranty";

export function ClaimCard({ c, photos = 0, now, showStatus = false }: { c: ClaimFull; photos?: number; now: Date; showStatus?: boolean }) {
  const sla = getSla(c, now);
  const w = getWarranty(c.unit.delivered_at, c.discipline.warranty_months, c.created_at);
  return (
    <Link
      href={`/panel/reclamos/${c.id}`}
      className="group relative block overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.035] p-3.5 pl-4 transition hover:border-white/20 hover:bg-white/[0.06]"
    >
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: SLA_COLORS[sla.level] }} />
      <div className="flex items-center justify-between gap-2 text-[11px] text-white/45">
        <span className="font-mono tracking-wide">{claimCode(c.number)}</span>
        <span className="flex items-center gap-1.5">
          {c.reopen_count > 0 && (
            <span className="flex items-center gap-0.5 text-amber-300" title="Reabierto por el cliente">
              <RotateCcw className="h-3 w-3" />
              {c.reopen_count}
            </span>
          )}
          {photos > 0 && (
            <span className="flex items-center gap-0.5">
              <Camera className="h-3 w-3" />
              {photos}
            </span>
          )}
          {fmtAgo(c.created_at, now)}
        </span>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="whitespace-nowrap text-xl font-semibold tracking-tight text-white">{c.unit.code}</span>
        {c.priority === "urgente" && <UrgentTag />}
        {w.state === "vencida" && <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/60">Sin garantía</span>}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <DisciplineBadge icon={c.discipline.icon} color={c.discipline.color} size="sm" />
        <span className="truncate text-[13px] font-medium text-white/80">
          {c.discipline.name}
          {c.area && <span className="text-white/40"> · {c.area}</span>}
        </span>
      </div>
      <p className="mt-2 line-clamp-2 text-[13px] leading-snug text-white/50">{c.description}</p>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
        <span className={`min-w-0 truncate text-xs ${c.contractor ? "text-white/65" : "font-medium text-violet-300"}`}>{c.contractor?.name || "Sin asignar"}</span>
        <span className="shrink-0 whitespace-nowrap">{showStatus ? <StatusPill status={c.status} /> : <SlaText claim={c} now={now} />}</span>
      </div>
      {c.status === "visita_programada" && c.visit_at && <div className="mt-1.5 text-[11px] text-cyan-300/80">Visita: {fmtDateTime(c.visit_at)}</div>}
    </Link>
  );
}

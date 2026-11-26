import { CheckCircle2, Inbox, Siren, UserCheck } from "lucide-react";
import { AutoRefresh } from "@/components/client-bits";
import { DisciplineBadge } from "@/components/DisciplineIcon";
import { SlaDot } from "@/components/Status";
import { STATUS } from "@/lib/constants";
import { claimCode } from "@/lib/format";
import { getSla, slaLabel } from "@/lib/sla";
import { computeStats } from "@/lib/stats";
import type { ClaimFull } from "@/lib/types";
import { Kpi } from "./Kpi";

export function TvView({ claims, project, now }: { claims: ClaimFull[]; project: string; now: Date }) {
  const s = computeStats(claims, now);
  const time = new Intl.DateTimeFormat("es-DO", { timeZone: "America/Santo_Domingo", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(now);
  const maxC = Math.max(...s.byContractor.map((b) => b.open), 1);

  return (
    <div className="panel-bg flex min-h-dvh flex-col gap-5 p-6 text-white xl:p-8">
      <AutoRefresh seconds={60} />
      <header className="flex items-end justify-between">
        <div>
          <div className="text-sm font-semibold uppercase tracking-[0.25em] text-brand-300/80">{project}</div>
          <h1 className="text-4xl font-semibold tracking-tight">Garantías · Post-venta</h1>
        </div>
        <div className="text-right text-lg text-white/50 first-letter:uppercase">{time}</div>
      </header>

      <div className="grid grid-cols-4 gap-4">
        <Kpi big label="Abiertos" value={s.open.length} sub={`${s.newToday.length} nuevos en 24 h`} icon={Inbox} />
        <Kpi big label="Vencidos" value={s.overdue.length} sub="pasaron su plazo" color="#ef4444" icon={Siren} />
        <Kpi big label="Por asignar" value={s.unassigned.length} sub="administración" color="#a78bfa" icon={UserCheck} />
        <Kpi big label="Cerrados 30 días" value={s.closed30.length} sub={s.avgClose !== null ? `promedio ${s.avgClose.toFixed(1)} días` : "—"} color="#10b981" icon={CheckCircle2} />
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-3 gap-4">
        <section className="glass col-span-2 flex min-h-0 flex-col rounded-3xl p-6">
          <h2 className="mb-4 text-xl font-semibold">Requieren atención</h2>
          <ul className="min-h-0 flex-1 space-y-2 overflow-hidden">
            {s.attention.length === 0 && <li className="py-16 text-center text-2xl text-white/40">Todo al día ✨</li>}
            {s.attention.slice(0, 8).map((c) => {
              const info = getSla(c, now);
              return (
                <li key={c.id} className="flex items-center gap-5 rounded-2xl bg-white/[0.03] px-5 py-3.5">
                  <SlaDot info={info} />
                  <span className="w-28 text-3xl font-semibold tracking-tight">{c.unit.code}</span>
                  <DisciplineBadge icon={c.discipline.icon} color={c.discipline.color} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-lg text-white/90">{c.discipline.name}</div>
                    <div className="truncate text-sm text-white/45">
                      {claimCode(c.number)} · {STATUS[c.status].label} · {c.contractor?.name || "sin contratista"}
                    </div>
                  </div>
                  <span className={`shrink-0 text-lg font-semibold ${info.level === "vencido" ? "text-red-300" : "text-amber-300"}`}>{slaLabel(info, now)}</span>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="glass flex flex-col rounded-3xl p-6">
          <h2 className="mb-4 text-xl font-semibold">Contratistas</h2>
          <ul className="space-y-4">
            {s.byContractor.slice(0, 8).map((b) => (
              <li key={b.key}>
                <div className="flex items-baseline justify-between text-lg">
                  <span className="truncate text-white/85">{b.name}</span>
                  <span className="tabular shrink-0">
                    <b>{b.open}</b>
                    {b.overdue > 0 && <span className="ml-2 text-base text-red-300">{b.overdue} venc.</span>}
                  </span>
                </div>
                <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
                  <div className="h-full bg-red-500" style={{ width: `${(b.overdue / maxC) * 100}%` }} />
                  <div className="h-full bg-brand-400" style={{ width: `${((b.open - b.overdue) / maxC) * 100}%` }} />
                </div>
              </li>
            ))}
            {s.byContractor.length === 0 && <li className="text-white/40">Sin reclamos asignados</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}

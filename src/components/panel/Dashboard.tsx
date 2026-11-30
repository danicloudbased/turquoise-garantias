import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Hourglass, Inbox, Search, Siren, Star, UserCheck, Wrench, X } from "lucide-react";
import Link from "next/link";
import { AutoRefresh } from "@/components/client-bits";
import { DisciplineBadge } from "@/components/DisciplineIcon";
import { SlaDot, StatusPill, UrgentTag } from "@/components/Status";
import { OPEN_STATUSES, STATUS } from "@/lib/constants";
import { claimCode } from "@/lib/format";
import { getSla, slaLabel, urgencyScore } from "@/lib/sla";
import { computeStats } from "@/lib/stats";
import type { ClaimFull, Contractor, Discipline } from "@/lib/types";
import { ClaimCard } from "./ClaimCard";
import { Kpi } from "./Kpi";

export interface Filters {
  d?: string;
  c?: string;
  q?: string;
  f?: string;
  vista?: string;
}

export interface SetupItem {
  label: string;
  href: string;
}

export function applyFilters(claims: ClaimFull[], f: Filters, now: Date) {
  const q = f.q?.trim().toLowerCase();
  return claims.filter((c) => {
    if (f.d && c.discipline.id !== f.d) return false;
    if (f.c === "sin") {
      if (c.contractor) return false;
    } else if (f.c && c.contractor?.id !== f.c) return false;
    if (f.f === "vencidos" && getSla(c, now).level !== "vencido") return false;
    if (f.f === "urgentes" && c.priority !== "urgente") return false;
    if (q) {
      const hay = `${claimCode(c.number)} ${c.unit.code} ${c.reporter_name} ${c.description} ${c.area ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function qs(base: Filters, patch: Partial<Filters>) {
  const merged = { ...base, ...patch };
  const p = new URLSearchParams();
  Object.entries(merged).forEach(([k, v]) => v && p.set(k, v));
  const s = p.toString();
  return s ? `/panel/reclamos?${s}` : "/panel/reclamos";
}

export function Dashboard({
  claims,
  photoCounts,
  filters,
  disciplines,
  contractors,
  setup,
  now,
}: {
  claims: ClaimFull[];
  photoCounts: Record<string, number>;
  filters: Filters;
  disciplines: Pick<Discipline, "id" | "name">[];
  contractors: Pick<Contractor, "id" | "name">[];
  setup: SetupItem[];
  now: Date;
}) {
  const shown = applyFilters(claims, filters, now);
  const s = computeStats(shown, now);
  const anyFilter = !!(filters.d || filters.c || filters.q || filters.f);
  const hour = Number(new Intl.DateTimeFormat("es-DO", { timeZone: "America/Santo_Domingo", hour: "numeric", hour12: false }).format(now));
  const greet = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";

  return (
    <div className="mx-auto max-w-[1600px] space-y-5 px-4 py-6 sm:px-6">
      <AutoRefresh seconds={90} />

      {setup.length > 0 && (
        <div className="glass flex flex-col gap-3 rounded-2xl border-amber-400/20 bg-amber-400/[0.06] p-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
            <AlertTriangle className="h-4 w-4" /> Configuración pendiente
          </div>
          <div className="flex flex-wrap gap-2">
            {setup.map((i) => (
              <Link key={i.label} href={i.href} className="rounded-lg bg-amber-300/10 px-2.5 py-1 text-xs font-medium text-amber-100 ring-1 ring-amber-300/20 hover:bg-amber-300/20">
                {i.label} →
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Encabezado + filtros */}
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">{greet} 👋</h1>
          <p className="mt-1 text-sm text-white/50">
            {s.overdue.length > 0 ? (
              <>
                Hay <b className="text-red-300">{s.overdue.length} reclamo(s) vencido(s)</b> y {s.unassigned.length} por asignar.
              </>
            ) : s.unassigned.length > 0 ? (
              <>Nada vencido. {s.unassigned.length} reclamo(s) esperan asignación.</>
            ) : (
              <>Todo al día. ✨</>
            )}
          </p>
        </div>
        <form className="flex flex-wrap items-center gap-2" action="/panel/reclamos">
          {filters.vista && <input type="hidden" name="vista" value={filters.vista} />}
          {filters.f && <input type="hidden" name="f" value={filters.f} />}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
            <input name="q" defaultValue={filters.q} placeholder="Apto, TQ-0001, nombre…" className="field-dark w-56 py-2 pl-9 text-sm" />
          </div>
          <select name="d" defaultValue={filters.d || ""} className="field-dark w-auto py-2 text-sm">
            <option value="">Todas las disciplinas</option>
            {disciplines.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <select name="c" defaultValue={filters.c || ""} className="field-dark w-auto py-2 text-sm">
            <option value="">Todos los contratistas</option>
            <option value="sin">— Sin asignar —</option>
            {contractors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <button className="btn-ghost py-2">Filtrar</button>
          {anyFilter && (
            <Link href={qs({ vista: filters.vista }, {})} className="btn py-2 text-white/60 hover:text-white">
              <X className="h-4 w-4" /> Limpiar
            </Link>
          )}
          <div className="ml-1 flex rounded-xl border border-white/10 p-0.5 text-sm">
            <Link href={qs(filters, { vista: undefined })} className={`rounded-lg px-3 py-1.5 ${filters.vista !== "lista" ? "bg-white/10 text-white" : "text-white/50"}`}>
              Tablero
            </Link>
            <Link href={qs(filters, { vista: "lista" })} className={`rounded-lg px-3 py-1.5 ${filters.vista === "lista" ? "bg-white/10 text-white" : "text-white/50"}`}>
              Lista
            </Link>
          </div>
        </form>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Abiertos" value={s.open.length} sub={`${s.newToday.length} nuevo(s) en 24 h`} icon={Inbox} />
        <Kpi label="Vencidos" value={s.overdue.length} sub="Pasaron su plazo" color="#ef4444" icon={Siren} href={qs(filters, { f: filters.f === "vencidos" ? undefined : "vencidos" })} />
        <Kpi label="Por asignar" value={s.unassigned.length} sub="Esperan a la administración" color="#a78bfa" icon={UserCheck} href={qs(filters, { c: "sin" })} />
        <Kpi label="Con contratista" value={s.inWork.length} sub="Asignados, visita o reparación" color="#60a5fa" icon={Wrench} />
        <Kpi label="Espera cliente" value={s.waitingClient.length} sub="Se cierran solos en 5 días" color="#34d399" icon={Hourglass} />
        <Kpi
          label="Cerrados · 30 d"
          value={s.closed30.length}
          sub={`${s.avgClose !== null ? `Prom. ${s.avgClose.toFixed(1)} días` : "Sin cierres aún"}${s.avgRating ? ` · ★ ${s.avgRating.toFixed(1)}` : ""}`}
          color="#10b981"
          icon={CheckCircle2}
        />
      </div>

      {/* Atención + desgloses */}
      <div className="grid gap-4 lg:grid-cols-3">
        <section className="glass rounded-2xl p-4 lg:col-span-1">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
            <Clock className="h-4 w-4 text-red-300" /> Requieren atención hoy
            <span className="ml-auto text-xs font-normal text-white/40">{s.attention.length}</span>
          </h2>
          {s.attention.length === 0 ? (
            <p className="py-6 text-center text-sm text-white/40">Nada urgente ni vencido 🎉</p>
          ) : (
            <ul className="-mx-1 max-h-[360px] space-y-1 overflow-y-auto pr-1">
              {s.attention.slice(0, 12).map((c) => {
                const info = getSla(c, now);
                return (
                  <li key={c.id}>
                    <Link href={`/panel/reclamos/${c.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/5">
                      <SlaDot info={info} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-sm">
                          <b className="text-white">{c.unit.code}</b>
                          <span className="truncate text-white/55">{c.discipline.name}</span>
                          {c.priority === "urgente" && <UrgentTag />}
                        </div>
                        <div className="truncate text-xs text-white/40">
                          {claimCode(c.number)} · {info.action} · {c.contractor?.name || "sin contratista"}
                        </div>
                      </div>
                      <span className={`shrink-0 text-xs font-medium ${info.level === "vencido" ? "text-red-300" : "text-amber-300"}`}>{slaLabel(info, now).replace("Vencido hace ", "−").replace("Vence en ", "")}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="glass rounded-2xl p-4">
          <h2 className="mb-3 text-sm font-semibold text-white">Abiertos por disciplina</h2>
          <ul className="space-y-2.5">
            {s.byDiscipline.filter((b) => b.open > 0).length === 0 && <li className="py-6 text-center text-sm text-white/40">Sin reclamos abiertos</li>}
            {s.byDiscipline
              .filter((b) => b.open > 0)
              .map((b) => {
                const max = Math.max(...s.byDiscipline.map((x) => x.open), 1);
                return (
                  <li key={b.key}>
                    <Link href={qs(filters, { d: filters.d === b.key ? undefined : b.key })} className="group flex items-center gap-3">
                      <DisciplineBadge icon={b.icon!} color={b.color!} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2 text-[13px]">
                          <span className="truncate text-white/80 group-hover:text-white">{b.name}</span>
                          <span className="tabular shrink-0 text-white">
                            {b.open}
                            {b.overdue > 0 && <span className="ml-1.5 text-xs text-red-300">{b.overdue} venc.</span>}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                          <div className="h-full rounded-full" style={{ width: `${(b.open / max) * 100}%`, background: b.color }} />
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
          </ul>
        </section>

        <section className="glass rounded-2xl p-4">
          <h2 className="mb-3 text-sm font-semibold text-white">Contratistas</h2>
          {s.byContractor.length === 0 ? (
            <p className="py-6 text-center text-sm text-white/40">Aún no hay reclamos asignados</p>
          ) : (
            <table className="w-full text-[13px]">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-white/35">
                  <th className="pb-2 font-medium">Contratista</th>
                  <th className="pb-2 text-right font-medium">Abiertos</th>
                  <th className="pb-2 text-right font-medium">Venc.</th>
                  <th className="pb-2 text-right font-medium" title="Promedio de días para cerrar (30 días)">Prom.</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {s.byContractor.map((b) => (
                  <tr key={b.key} className="border-t border-white/[0.05]">
                    <td className="max-w-0 py-2">
                      <Link href={qs(filters, { c: filters.c === b.key ? undefined : b.key })} className="block truncate text-white/80 hover:text-white">
                        {b.name}
                      </Link>
                    </td>
                    <td className="py-2 text-right text-white">{b.open}</td>
                    <td className={`py-2 text-right ${b.overdue ? "font-semibold text-red-300" : "text-white/30"}`}>{b.overdue}</td>
                    <td className="py-2 text-right text-white/50">{b.avgDays !== null ? `${b.avgDays.toFixed(1)} d` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      {filters.vista === "lista" ? <ListView claims={shown} now={now} /> : <Board claims={shown} photoCounts={photoCounts} now={now} />}

      <p className="flex items-center justify-center gap-1.5 pb-4 text-center text-xs text-white/30">
        <Star className="h-3 w-3" /> Se actualiza solo cada 90 segundos · Semáforo: <span className="text-emerald-400">a tiempo</span> ·{" "}
        <span className="text-amber-400">por vencer</span> · <span className="text-red-400">vencido</span>
      </p>
    </div>
  );
}

function Board({ claims, photoCounts, now }: { claims: ClaimFull[]; photoCounts: Record<string, number>; now: Date }) {
  return (
    <div className="board-scroll -mx-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
      <div className="grid min-w-[1180px] grid-cols-5 gap-3">
        {OPEN_STATUSES.map((st) => {
          const list = claims.filter((c) => c.status === st).sort((a, b) => urgencyScore(b, now) - urgencyScore(a, now));
          const over = list.filter((c) => getSla(c, now).level === "vencido").length;
          return (
            <section key={st} className="flex min-h-[200px] flex-col rounded-2xl border border-white/[0.06] bg-white/[0.015]">
              <header className="flex items-center gap-2 border-b border-white/[0.06] px-3.5 py-3">
                <span className="h-2 w-2 rounded-full" style={{ background: STATUS[st].color }} />
                <h3 className="truncate whitespace-nowrap text-sm font-semibold text-white">{STATUS[st].label}</h3>
                <span className="tabular rounded-md bg-white/[0.07] px-1.5 text-xs text-white/70">{list.length}</span>
                {over > 0 && <span className="ml-auto shrink-0 whitespace-nowrap rounded-md bg-red-500/15 px-1.5 py-0.5 text-[11px] font-semibold text-red-300">{over} venc.</span>}
              </header>
              <div className="flex-1 space-y-2.5 overflow-y-auto p-2.5" style={{ maxHeight: "calc(100dvh - 220px)" }}>
                {list.length === 0 && <div className="py-8 text-center text-xs text-white/25">Vacío</div>}
                {list.map((c) => (
                  <ClaimCard key={c.id} c={c} photos={photoCounts[c.id] || 0} now={now} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function ListView({ claims, now }: { claims: ClaimFull[]; now: Date }) {
  const open = claims.filter((c) => OPEN_STATUSES.includes(c.status)).sort((a, b) => urgencyScore(b, now) - urgencyScore(a, now));
  const closed = claims.filter((c) => !OPEN_STATUSES.includes(c.status));
  return (
    <div className="glass overflow-x-auto rounded-2xl">
      <table className="w-full min-w-[900px] text-sm">
        <thead>
          <tr className="border-b border-white/[0.06] text-left text-[11px] uppercase tracking-wider text-white/40">
            <th className="px-4 py-3 font-medium">Reclamo</th>
            <th className="px-2 py-3 font-medium">Apto</th>
            <th className="px-2 py-3 font-medium">Disciplina</th>
            <th className="px-2 py-3 font-medium">Estado</th>
            <th className="px-2 py-3 font-medium">Contratista</th>
            <th className="px-2 py-3 font-medium">Tiempo</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody>
          {[...open, ...closed].map((c) => {
            const info = getSla(c, now);
            return (
              <tr key={c.id} className="border-b border-white/[0.04] hover:bg-white/[0.03]">
                <td className="px-4 py-2.5">
                  <span className="flex items-center gap-2.5">
                    <SlaDot info={info} pulse={false} />
                    <span className="font-mono text-xs text-white/60">{claimCode(c.number)}</span>
                    {c.priority === "urgente" && <UrgentTag />}
                  </span>
                </td>
                <td className="px-2 py-2.5 font-semibold text-white">{c.unit.code}</td>
                <td className="px-2 py-2.5">
                  <span className="flex items-center gap-2 text-white/75">
                    <DisciplineBadge icon={c.discipline.icon} color={c.discipline.color} size="sm" />
                    {c.discipline.name}
                  </span>
                </td>
                <td className="px-2 py-2.5">
                  <StatusPill status={c.status} />
                </td>
                <td className="px-2 py-2.5 text-white/65">{c.contractor?.name || <span className="text-violet-300">Sin asignar</span>}</td>
                <td className={`px-2 py-2.5 text-xs ${info.level === "vencido" ? "text-red-300" : info.level === "alerta" ? "text-amber-300" : "text-white/45"}`}>{slaLabel(info, now)}</td>
                <td className="px-4 py-2.5 text-right">
                  <Link href={`/panel/reclamos/${c.id}`} className="inline-flex items-center gap-1 text-xs font-medium text-brand-300 hover:text-brand-200">
                    Abrir <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </td>
              </tr>
            );
          })}
          {claims.length === 0 && (
            <tr>
              <td colSpan={7} className="py-12 text-center text-white/40">
                No hay reclamos con estos filtros
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

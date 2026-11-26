import { CalendarClock, CheckCircle2, ChevronDown, Clock, Flag, Hammer, MapPin, MessageCircle, Phone } from "lucide-react";
import { SubmitButton } from "@/components/client-bits";
import { DisciplineBadge } from "@/components/DisciplineIcon";
import { PhotoInput } from "@/components/PhotoInput";
import { PublicCard, PublicShell } from "@/components/PublicShell";
import { StatusPill } from "@/components/Status";
import { PROJECT_NAME } from "@/lib/constants";
import { claimCode, fmtAgo, fmtDate, fmtDateTime, isoToLocalInput, prettyPhone, telLink, waLink } from "@/lib/format";
import { msgContractorToClient } from "@/lib/links";
import { getSla, SLA_COLORS, slaLabel, urgencyScore } from "@/lib/sla";
import type { ClaimFile, ClaimFull, Contractor } from "@/lib/types";
import { flagClaim, resolveClaim, scheduleVisit, startWork } from "./actions";

export function PortalView({
  token,
  contractor,
  claims,
  files,
  now,
}: {
  token: string;
  contractor: Contractor;
  claims: ClaimFull[];
  files: Record<string, ClaimFile[]>;
  now: Date;
}) {
  const working = claims.filter((c) => ["asignado", "visita_programada", "en_proceso"].includes(c.status)).sort((a, b) => urgencyScore(b, now) - urgencyScore(a, now));
  const waiting = claims.filter((c) => c.status === "resuelto");
  const closed = claims.filter((c) => c.status === "cerrado");
  const overdue = working.filter((c) => getSla(c, now).level === "vencido").length;
  const toSchedule = working.filter((c) => c.status === "asignado").length;
  const visits = working.filter((c) => c.status === "visita_programada").length;

  return (
    <PublicShell
      eyebrow={`${PROJECT_NAME} · Portal del contratista`}
      title={contractor.name}
      subtitle="Reclamos de garantía asignados a su empresa. Cada cambio que registre aquí le llega al cliente automáticamente."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-4 gap-2">
          <Stat n={working.length} label="Pendientes" />
          <Stat n={toSchedule} label="Sin visita" color="#2563eb" />
          <Stat n={visits} label="Visitas" color="#0891b2" />
          <Stat n={overdue} label="Vencidos" color="#dc2626" />
        </div>

        {working.length === 0 && (
          <PublicCard>
            <p className="py-6 text-center text-slate-500">
              <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-emerald-500" /> No tiene reclamos pendientes. ¡Gracias!
            </p>
          </PublicCard>
        )}

        {working.map((c) => (
          <ClaimItem key={c.id} c={c} token={token} files={files[c.id] || []} now={now} />
        ))}

        {waiting.length > 0 && (
          <PublicCard>
            <h2 className="mb-2 font-semibold">Esperando confirmación del cliente</h2>
            <ul className="divide-y divide-slate-100 text-sm">
              {waiting.map((c) => (
                <li key={c.id} className="flex justify-between py-2">
                  <span>
                    <b>{c.unit.code}</b> · {c.discipline.name}
                  </span>
                  <span className="text-slate-400">{claimCode(c.number)}</span>
                </li>
              ))}
            </ul>
          </PublicCard>
        )}
        {closed.length > 0 && (
          <PublicCard>
            <h2 className="mb-2 font-semibold">Cerrados (últimos 30 días): {closed.length}</h2>
            <ul className="divide-y divide-slate-100 text-sm text-slate-500">
              {closed.slice(0, 15).map((c) => (
                <li key={c.id} className="flex justify-between py-2">
                  <span>
                    {c.unit.code} · {c.discipline.name}
                  </span>
                  <span>
                    {fmtDate(c.closed_at)}
                    {c.client_rating ? ` · ${c.client_rating}★` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </PublicCard>
        )}
        <p className="text-center text-xs text-slate-400">Este enlace es personal de {contractor.name}. No lo comparta fuera de su equipo.</p>
      </div>
    </PublicShell>
  );
}

function Stat({ n, label, color }: { n: number; label: string; color?: string }) {
  return (
    <div className="rounded-2xl bg-white p-3 text-center shadow-sm ring-1 ring-slate-900/5">
      <div className="tabular text-2xl font-bold" style={{ color: n && color ? color : "#0f172a" }}>
        {n}
      </div>
      <div className="text-[11px] font-medium text-slate-500">{label}</div>
    </div>
  );
}

function ClaimItem({ c, token, files, now }: { c: ClaimFull; token: string; files: ClaimFile[]; now: Date }) {
  const sla = getSla(c, now);
  const photos = files.filter((f) => f.kind === "reporte");
  const wa = waLink(c.reporter_phone, msgContractorToClient(c));
  const tel = telLink(c.reporter_phone);
  return (
    <PublicCard className="overflow-hidden !p-0">
      <div className="h-1.5" style={{ background: SLA_COLORS[sla.level] }} />
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="font-mono">{claimCode(c.number)}</span> · {fmtAgo(c.created_at, now)}
              {c.priority === "urgente" && <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-red-700">Urgente</span>}
              {c.reopen_count > 0 && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">Reabierto</span>}
            </div>
            <div className="mt-0.5 text-2xl font-bold tracking-tight">Apto {c.unit.code}</div>
          </div>
          <StatusPill status={c.status} variant="light" />
        </div>

        <div className="mt-2 text-sm font-semibold" style={{ color: SLA_COLORS[sla.level] === "#22c55e" ? "#15803d" : SLA_COLORS[sla.level] }}>
          <Clock className="mr-1 inline h-4 w-4" />
          {sla.action}: {slaLabel(sla, now).toLowerCase()}
        </div>

        <div className="mt-4 flex items-center gap-3">
          <DisciplineBadge icon={c.discipline.icon} color={c.discipline.color} />
          <div>
            <div className="font-semibold">{c.discipline.name}</div>
            {c.area && (
              <div className="flex items-center gap-1 text-sm text-slate-500">
                <MapPin className="h-3.5 w-3.5" />
                {c.area}
              </div>
            )}
          </div>
        </div>
        <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-slate-700">{c.description}</p>

        {photos.length > 0 && (
          <div className="mt-3 grid grid-cols-4 gap-2">
            {photos.map((f) => (
              <a key={f.id} href={f.url} target="_blank" className="block aspect-square overflow-hidden rounded-xl bg-slate-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.url} alt="" className="h-full w-full object-cover" loading="lazy" />
              </a>
            ))}
          </div>
        )}

        <div className="mt-4 rounded-2xl bg-slate-50 p-3.5">
          <div className="text-sm">
            <b>{c.reporter_name}</b> · {prettyPhone(c.reporter_phone)}
          </div>
          {c.availability && <div className="text-xs text-slate-500">Disponibilidad: {c.availability}</div>}
          {wa ? (
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <a href={wa} target="_blank" className="btn bg-[#25D366] py-2.5 text-[#05300f]">
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
              {tel && (
                <a href={tel} className="btn border border-slate-200 bg-white py-2.5 text-slate-700">
                  <Phone className="h-4 w-4" /> Llamar
                </a>
              )}
            </div>
          ) : (
            <div className="mt-1.5 text-xs text-slate-500">Es un usuario de WhatsApp: búsquelo en la app para escribirle.</div>
          )}
        </div>

        {/* Acciones */}
        <div className="mt-4 space-y-3">
          <form action={scheduleVisit.bind(null, token)} className="rounded-2xl border border-cyan-200 bg-cyan-50/50 p-3.5">
            <input type="hidden" name="claim_id" value={c.id} />
            <label className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-cyan-900">
              <CalendarClock className="h-4 w-4" /> {c.visit_at ? `Visita: ${fmtDateTime(c.visit_at)} · reprogramar` : "Programar visita"}
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input type="datetime-local" name="visit_at" required defaultValue={isoToLocalInput(c.visit_at)} className="field min-w-0 flex-1 py-2.5" />
              <SubmitButton className="btn shrink-0 bg-cyan-700 py-3 text-white hover:bg-cyan-800" pendingText="…">
                Guardar fecha de visita
              </SubmitButton>
            </div>
          </form>

          {c.status !== "en_proceso" && (
            <form action={startWork.bind(null, token)}>
              <input type="hidden" name="claim_id" value={c.id} />
              <SubmitButton className="btn w-full border border-amber-200 bg-amber-50 py-3 text-amber-900 hover:bg-amber-100" pendingText="…">
                <Hammer className="h-4 w-4" /> Estoy trabajando en esto
              </SubmitButton>
            </form>
          )}

          <details className="group rounded-2xl border border-emerald-200 bg-emerald-50/50" open={c.status === "en_proceso"}>
            <summary className="flex cursor-pointer list-none items-center justify-between p-3.5 text-sm font-semibold text-emerald-900">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" /> Marcar como resuelto
              </span>
              <ChevronDown className="h-4 w-4 transition group-open:rotate-180" />
            </summary>
            <form action={resolveClaim.bind(null, token)} className="space-y-3 px-3.5 pb-3.5">
              <input type="hidden" name="claim_id" value={c.id} />
              <textarea name="note" rows={2} className="field" placeholder="¿Qué se hizo? (se le muestra al cliente)" />
              <PhotoInput name="evidencia" max={6} label="Fotos del trabajo" />
              <SubmitButton className="btn w-full bg-emerald-600 py-3 text-white hover:bg-emerald-700" pendingText="Enviando…">
                Confirmar resuelto
              </SubmitButton>
              <p className="text-xs text-emerald-800/70">El cliente recibe un aviso para confirmar. Si dice que sigue el problema, el reclamo vuelve a usted.</p>
            </form>
          </details>

          <details className="rounded-2xl">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 px-1 text-xs font-medium text-slate-400 hover:text-slate-600">
              <Flag className="h-3.5 w-3.5" /> No corresponde a garantía / mal uso
            </summary>
            <form action={flagClaim.bind(null, token)} className="mt-2 space-y-2">
              <input type="hidden" name="claim_id" value={c.id} />
              <textarea name="note" required rows={2} className="field text-sm" placeholder="Explique por qué (la administración decide)" />
              <SubmitButton className="btn w-full border border-slate-200 bg-white text-slate-700">Avisar a la administración</SubmitButton>
            </form>
          </details>
        </div>
      </div>
    </PublicCard>
  );
}

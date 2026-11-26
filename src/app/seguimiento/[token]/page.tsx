import { CalendarClock, CheckCircle2, MessageCircle, Plus, RotateCcw, ThumbsUp, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShareButton, SubmitButton } from "@/components/client-bits";
import { DisciplineBadge } from "@/components/DisciplineIcon";
import { PublicCard, PublicShell } from "@/components/PublicShell";
import { StatusPill } from "@/components/Status";
import { ADMIN_WHATSAPP, CLIENT_STEPS, PROJECT_NAME, STATUS } from "@/lib/constants";
import { getClaimByToken, getEvents, getFiles } from "@/lib/data";
import { claimCode, fmtDate, fmtDateTime, waLink } from "@/lib/format";
import { trackingUrl } from "@/lib/links";
import { confirmResolved, reopenClaim } from "./actions";

export const metadata: Metadata = { title: "Seguimiento de reclamo" };

export default async function SeguimientoPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ nuevo?: string; gracias?: string; reabierto?: string }>;
}) {
  const { token } = await params;
  const sp = await searchParams;
  const c = await getClaimByToken(token);
  if (!c) notFound();

  const [events, files] = await Promise.all([getEvents(c.id, true), getFiles([c.id])]);
  const photos = files[c.id] || [];
  const code = claimCode(c.number);
  const adminWa = waLink(ADMIN_WHATSAPP, `Hola, escribo por mi reclamo ${code} (apto ${c.unit.code}).`);
  const step = STATUS[c.status].step;
  const canReopen = c.status === "cerrado" && c.closed_at && Date.now() - new Date(c.closed_at).getTime() < 15 * 86_400_000;

  return (
    <PublicShell eyebrow={`${PROJECT_NAME} · Reclamo ${code}`} title={STATUS[c.status].client} subtitle={STATUS[c.status].hint}>
      <div className="space-y-4">
        {sp.nuevo && (
          <PublicCard className="bg-gradient-to-br from-brand-50 to-white ring-brand-600/20">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-brand-600" />
              <div className="min-w-0">
                <h2 className="text-lg font-semibold">Recibimos su reclamo {code}</h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  <b>Guarde este enlace</b> para ver el avance en cualquier momento. También le avisaremos por correo si lo dejó.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <ShareButton url={trackingUrl(c.public_token)} title={`Reclamo ${code}`} className="btn bg-brand-600 text-white hover:bg-brand-700" />
                </div>
              </div>
            </div>
          </PublicCard>
        )}
        {sp.gracias && (
          <PublicCard className="ring-emerald-600/20">
            <p className="flex items-center gap-2 font-semibold text-emerald-700">
              <ThumbsUp className="h-5 w-5" /> ¡Gracias por confirmar! Reclamo cerrado.
            </p>
          </PublicCard>
        )}
        {sp.reabierto && (
          <PublicCard className="ring-amber-500/30">
            <p className="flex items-center gap-2 font-semibold text-amber-700">
              <RotateCcw className="h-5 w-5" /> Reabrimos su reclamo y avisamos al contratista.
            </p>
          </PublicCard>
        )}

        {/* Progreso */}
        <PublicCard>
          <div className="flex items-center justify-between gap-3">
            <div className="text-sm text-slate-500">
              Apto <b className="text-slate-900">{c.unit.code}</b> · {fmtDate(c.created_at)}
            </div>
            <StatusPill status={c.status} variant="light" client />
          </div>
          {c.status !== "no_procede" && (
            <ol className="mt-5 grid grid-cols-6 gap-1.5">
              {CLIENT_STEPS.map((s) => {
                const st = STATUS[s].step;
                const done = st <= step;
                return (
                  <li key={s} className="min-w-0">
                    <div className={`h-1.5 rounded-full ${done ? "bg-brand-600" : "bg-slate-200"}`} />
                    <div className={`mt-1.5 truncate text-[10.5px] leading-tight ${st === step ? "font-semibold text-slate-900" : "text-slate-400"}`}>
                      {STATUS[s].short}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}

          {c.status === "visita_programada" && c.visit_at && (
            <div className="mt-5 flex items-center gap-3 rounded-2xl bg-cyan-50 p-4 ring-1 ring-cyan-200">
              <CalendarClock className="h-6 w-6 text-cyan-700" />
              <div>
                <div className="text-xs font-medium uppercase tracking-wider text-cyan-700">Visita</div>
                <div className="text-lg font-semibold text-slate-900">{fmtDateTime(c.visit_at)}</div>
              </div>
            </div>
          )}
          {c.contractor && ["asignado", "visita_programada", "en_proceso", "resuelto"].includes(c.status) && (
            <div className="mt-4 flex items-center gap-2 text-sm text-slate-600">
              <Wrench className="h-4 w-4 text-slate-400" /> Atiende: <b className="text-slate-900">{c.contractor.name}</b>
            </div>
          )}
          {c.status === "no_procede" && c.rejection_reason && <p className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">{c.rejection_reason}</p>}
        </PublicCard>

        {/* Confirmación del cliente */}
        {c.status === "resuelto" && (
          <PublicCard className="ring-2 ring-emerald-500/30">
            <h2 className="text-lg font-semibold">¿Quedó resuelto?</h2>
            {c.resolution_note && <p className="mt-1 text-sm italic text-slate-600">El contratista indica: “{c.resolution_note}”</p>}
            <form action={confirmResolved.bind(null, token)} className="mt-4">
              <div className="mb-3 text-sm text-slate-600">¿Cómo califica la atención? (opcional)</div>
              <div className="mb-4 flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className="cursor-pointer">
                    <input type="radio" name="rating" value={n} className="chip-input peer sr-only" />
                    <span className="chip inline-flex h-11 w-12 items-center justify-center gap-0.5 rounded-xl border border-slate-200 text-base font-semibold text-slate-700">
                      {n}
                      <span className="text-amber-400">★</span>
                    </span>
                  </label>
                ))}
              </div>
              <SubmitButton className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 py-4 text-base font-semibold text-white hover:bg-emerald-700" pendingText="Confirmando…">
                <ThumbsUp className="h-5 w-5" /> Sí, quedó resuelto
              </SubmitButton>
            </form>
            <ReopenForm token={token} />
          </PublicCard>
        )}
        {canReopen && (
          <PublicCard>
            <ReopenForm token={token} label="¿Volvió a fallar? Reabrir reclamo" />
          </PublicCard>
        )}

        {/* Detalle */}
        <PublicCard>
          <div className="flex items-center gap-3">
            <DisciplineBadge icon={c.discipline.icon} color={c.discipline.color} />
            <div>
              <div className="font-semibold">{c.discipline.name}</div>
              {c.area && <div className="text-sm text-slate-500">{c.area}</div>}
            </div>
          </div>
          <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-slate-700">{c.description}</p>
          {photos.length > 0 && (
            <div className="mt-4 grid grid-cols-3 gap-2">
              {photos.map((f) => (
                <a key={f.id} href={f.url} target="_blank" className="relative block aspect-square overflow-hidden rounded-xl bg-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={f.url} alt="" className="h-full w-full object-cover" />
                  {f.kind === "evidencia" && <span className="absolute bottom-1 left-1 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">Reparado</span>}
                </a>
              ))}
            </div>
          )}
        </PublicCard>

        {/* Historial */}
        <PublicCard>
          <h2 className="mb-4 font-semibold">Historial</h2>
          <ol className="relative space-y-4 border-l border-slate-200 pl-5">
            {events.map((e) => (
              <li key={e.id} className="relative">
                <span className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand-600 ring-4 ring-white" />
                <div className="text-sm text-slate-800">{e.message}</div>
                <div className="text-xs text-slate-400">{fmtDateTime(e.created_at)}</div>
              </li>
            ))}
          </ol>
        </PublicCard>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Link href={`/reclamo?u=${encodeURIComponent(c.unit.code)}`} className="btn flex-1 border border-slate-200 bg-white py-3.5 text-slate-800 hover:bg-slate-50">
            <Plus className="h-4 w-4" /> Reportar otro problema
          </Link>
          {adminWa && (
            <a
              href={adminWa}
              target="_blank"
              className="btn flex-1 bg-[#25D366] py-3.5 text-[#05300f] hover:brightness-105"
            >
              <MessageCircle className="h-4 w-4" /> Escribir a la administración
            </a>
          )}
        </div>
      </div>
    </PublicShell>
  );
}

function ReopenForm({ token, label = "No, todavía hay un problema" }: { token: string; label?: string }) {
  return (
    <details className="group mt-3">
      <summary className="flex cursor-pointer list-none items-center justify-center gap-2 rounded-2xl border border-slate-200 px-6 py-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
        <RotateCcw className="h-4 w-4" /> {label}
      </summary>
      <form action={reopenClaim.bind(null, token)} className="mt-3 space-y-3">
        <textarea name="reason" required rows={3} className="field" placeholder="¿Qué sigue fallando?" />
        <SubmitButton className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-6 py-3.5 font-semibold text-white hover:bg-amber-600" pendingText="Enviando…">
          Reabrir reclamo
        </SubmitButton>
      </form>
    </details>
  );
}

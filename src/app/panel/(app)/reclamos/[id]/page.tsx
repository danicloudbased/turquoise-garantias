import {
  ArrowLeft,
  Ban,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  Hammer,
  Lock,
  Mail,
  MessageCircle,
  Phone,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  Undo2,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton, SubmitButton } from "@/components/client-bits";
import { DisciplineBadge } from "@/components/DisciplineIcon";
import { SlaText, StatusPill, UrgentTag } from "@/components/Status";
import { requireStaff } from "@/lib/auth";
import { AUTO_CLOSE_DAYS } from "@/lib/constants";
import { getClaim, getEvents, getFiles, listContractors, listDisciplines } from "@/lib/data";
import { claimCode, fmtDate, fmtDateTime, isoToLocalInput, prettyPhone, telLink, waLink } from "@/lib/format";
import { msgToClient, msgToContractor, portalUrl, trackingUrl } from "@/lib/links";
import type { ClaimEvent, ClaimFile } from "@/lib/types";
import { getWarranty, WARRANTY_LABEL } from "@/lib/warranty";
import { assignAction, noteAction, resendContractorAction, statusAction, updateClaimAction } from "@/app/panel/actions";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const c = await getClaim((await params).id);
  return { title: c ? `${claimCode(c.number)} · ${c.unit.code}` : "Reclamo" };
}

const ACTOR: Record<string, string> = { cliente: "Cliente", admin: "Administración", contratista: "Contratista", sistema: "Sistema" };

export default async function ClaimDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const c = await getClaim(id);
  if (!c) notFound();
  const [events, files, contractors, disciplines] = await Promise.all([getEvents(c.id), getFiles([c.id]), listContractors(), listDisciplines()]);
  const photos = (files[c.id] || []).filter((f) => f.kind === "reporte");
  const evidence = (files[c.id] || []).filter((f) => f.kind === "evidencia");
  const discipline = disciplines.find((d) => d.id === c.discipline_id);
  const suggested = c.contractor_id || discipline?.contractor_id || "";
  const w = getWarranty(c.unit.delivered_at, c.discipline.warranty_months, c.created_at);
  const contractorWa = c.contractor ? waLink(c.contractor.phone, msgToContractor(c)) : null;
  const clientWa = waLink(c.reporter_phone, msgToClient(c));
  const clientTel = telLink(c.reporter_phone);
  const now = new Date();
  const active = contractors.filter((x) => x.active);
  const working = ["asignado", "visita_programada", "en_proceso"].includes(c.status);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <Link href="/panel/reclamos" className="inline-flex items-center gap-1.5 text-sm text-white/50 hover:text-white">
        <ArrowLeft className="h-4 w-4" /> Reclamos
      </Link>

      {/* Encabezado */}
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-white/45">
            <span className="font-mono">{claimCode(c.number)}</span>·<span>{fmtDateTime(c.created_at)}</span>
            {c.source === "panel" && <span className="rounded bg-white/10 px-1.5 text-[11px]">registrado por admin</span>}
            {c.reopen_count > 0 && (
              <span className="flex items-center gap-1 text-amber-300">
                <RotateCcw className="h-3.5 w-3.5" /> reabierto {c.reopen_count}×
              </span>
            )}
          </div>
          <h1 className="mt-1 flex flex-wrap items-center gap-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Apto {c.unit.code}
            {c.priority === "urgente" && <UrgentTag />}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SlaText claim={c} now={now} />
          <StatusPill status={c.status} />
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {/* Columna principal */}
        <div className="space-y-4 lg:col-span-2">
          <section className="glass rounded-2xl p-5">
            <div className="flex items-center gap-3">
              <DisciplineBadge icon={c.discipline.icon} color={c.discipline.color} size="lg" />
              <div>
                <div className="text-lg font-semibold text-white">{c.discipline.name}</div>
                <div className="text-sm text-white/50">{c.area || "Lugar no indicado"}</div>
              </div>
            </div>
            <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-white/85">{c.description}</p>
            {c.availability && (
              <p className="mt-3 flex items-center gap-2 text-sm text-white/55">
                <Clock className="h-4 w-4" /> Disponibilidad: {c.availability}
              </p>
            )}
            <Gallery files={photos} empty="El cliente no adjuntó fotos." />
            {(evidence.length > 0 || c.resolution_note) && (
              <div className="mt-5 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.05] p-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-300">Evidencia de reparación</div>
                {c.resolution_note && <p className="mt-2 text-sm text-white/80">{c.resolution_note}</p>}
                <Gallery files={evidence} />
              </div>
            )}
            {c.rejection_reason && (
              <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-white/70">
                <b className="text-white">No procede:</b> {c.rejection_reason}
              </div>
            )}
          </section>

          <section className="glass rounded-2xl p-5">
            <h2 className="mb-4 text-sm font-semibold text-white">Historial</h2>
            <form action={noteAction} className="mb-5 flex flex-col gap-2 sm:flex-row">
              <input type="hidden" name="claim_id" value={c.id} />
              <input name="note" placeholder="Agregar nota (llamada, acuerdo, observación)…" className="field-dark flex-1 py-2" required />
              <label className="flex items-center gap-1.5 whitespace-nowrap text-xs text-white/50">
                <input type="checkbox" name="public" className="accent-teal-400" /> Visible al cliente
              </label>
              <SubmitButton className="btn-ghost py-2">Guardar</SubmitButton>
            </form>
            <Timeline events={events} />
          </section>
        </div>

        {/* Columna de acciones */}
        <div className="space-y-4">
          <section className="glass-strong rounded-2xl p-5 ring-1 ring-brand-400/20">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-brand-300">Siguiente paso</h2>

            {c.status === "nuevo" && (
              <>
                {w.state === "vencida" && (
                  <p className="mb-3 rounded-xl bg-red-500/10 p-3 text-xs text-red-200 ring-1 ring-red-400/20">
                    ⚠️ La garantía de {c.discipline.name.toLowerCase()} venció el {fmtDate(w.until)}. Considere marcarlo como “No procede”.
                  </p>
                )}
                <form action={assignAction} className="space-y-3">
                  <input type="hidden" name="claim_id" value={c.id} />
                  <label className="label-dark">Enviar a contratista</label>
                  <select name="contractor_id" defaultValue={suggested} required className="field-dark">
                    <option value="" disabled>
                      Seleccione…
                    </option>
                    {active.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                        {x.id === discipline?.contractor_id ? " (garantía de esta disciplina)" : ""}
                      </option>
                    ))}
                  </select>
                  {active.length === 0 && (
                    <p className="text-xs text-amber-200">
                      Primero agregue contratistas en{" "}
                      <Link href="/panel/contratistas" className="underline">
                        Contratistas
                      </Link>
                      .
                    </p>
                  )}
                  <SubmitButton className="btn-brand w-full py-3" pendingText="Enviando…">
                    <Send className="h-4 w-4" /> Asignar y notificar
                  </SubmitButton>
                </form>
                <RejectForm claimId={c.id} />
              </>
            )}

            {working && c.contractor && (
              <div className="space-y-3">
                <div className="rounded-xl bg-white/[0.04] p-3.5">
                  <div className="text-sm font-semibold text-white">{c.contractor.name}</div>
                  <div className="text-xs text-white/50">
                    {[c.contractor.contact_name, prettyPhone(c.contractor.phone), c.contractor.email].filter(Boolean).join(" · ") || "Sin datos de contacto"}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {contractorWa ? (
                    <a href={contractorWa} target="_blank" className="btn-wa col-span-2 py-3">
                      <MessageCircle className="h-4 w-4" /> Enviar por WhatsApp
                    </a>
                  ) : null}
                  <CopyButton text={portalUrl(c.contractor.access_token)} label="Copiar portal" className="btn-ghost py-2 text-xs" />
                  <form action={resendContractorAction}>
                    <input type="hidden" name="claim_id" value={c.id} />
                    <SubmitButton className="btn-ghost w-full py-2 text-xs" pendingText="…">
                      <Mail className="h-3.5 w-3.5" /> Reenviar correo
                    </SubmitButton>
                  </form>
                </div>

                <div className="border-t border-white/10 pt-3">
                  <div className="label-dark">Registrar por el contratista</div>
                  <form action={statusAction} className="flex gap-2">
                    <input type="hidden" name="claim_id" value={c.id} />
                    <input type="hidden" name="status" value="visita_programada" />
                    <input type="datetime-local" name="visit_at" required defaultValue={isoToLocalInput(c.visit_at)} className="field-dark py-2 text-sm [color-scheme:dark]" />
                    <SubmitButton className="btn-ghost shrink-0 py-2 text-xs" pendingText="…">
                      <CalendarClock className="h-4 w-4" /> Visita
                    </SubmitButton>
                  </form>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {c.status !== "en_proceso" && <StatusButton id={c.id} status="en_proceso" icon={<Hammer className="h-3.5 w-3.5" />} label="En reparación" />}
                    <StatusButton id={c.id} status="resuelto" icon={<CheckCircle2 className="h-3.5 w-3.5" />} label="Resuelto" />
                  </div>
                </div>
                <details className="border-t border-white/10 pt-3">
                  <summary className="cursor-pointer text-xs font-medium text-white/50 hover:text-white">Reasignar / devolver</summary>
                  <form action={assignAction} className="mt-3 flex gap-2">
                    <input type="hidden" name="claim_id" value={c.id} />
                    <select name="contractor_id" defaultValue={c.contractor_id || ""} className="field-dark py-2 text-sm">
                      {active.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                    <SubmitButton className="btn-ghost shrink-0 py-2">Reasignar</SubmitButton>
                  </form>
                  <div className="mt-2">
                    <StatusButton id={c.id} status="nuevo" icon={<Undo2 className="h-3.5 w-3.5" />} label="Quitar contratista" />
                  </div>
                  <RejectForm claimId={c.id} />
                </details>
              </div>
            )}

            {c.status === "resuelto" && (
              <div className="space-y-3">
                <p className="text-sm text-white/70">
                  Esperando que el cliente confirme. Si no responde, se cierra solo el <b className="text-white">{fmtDate(new Date(new Date(c.status_changed_at).getTime() + AUTO_CLOSE_DAYS * 86_400_000))}</b>.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <StatusButton id={c.id} status="cerrado" icon={<Lock className="h-3.5 w-3.5" />} label="Cerrar ahora" />
                  <StatusButton id={c.id} status="asignado" icon={<RotateCcw className="h-3.5 w-3.5" />} label="Devolver" />
                </div>
              </div>
            )}

            {(c.status === "cerrado" || c.status === "no_procede") && (
              <div className="space-y-3">
                <p className="text-sm text-white/70">
                  {c.status === "cerrado" ? "Reclamo cerrado" : "Marcado como no procede"} el {fmtDate(c.closed_at)}.
                  {c.client_rating ? ` Calificación: ${"★".repeat(c.client_rating)}` : ""}
                </p>
                <StatusButton id={c.id} status={c.contractor_id ? "asignado" : "nuevo"} icon={<RotateCcw className="h-3.5 w-3.5" />} label="Reabrir" />
              </div>
            )}
          </section>

          <section className="glass rounded-2xl p-5">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/45">Cliente</h2>
            <div className="text-base font-semibold text-white">{c.reporter_name}</div>
            <div className="text-sm text-white/55">{prettyPhone(c.reporter_phone)}</div>
            {c.reporter_email && <div className="text-sm text-white/55">{c.reporter_email}</div>}
            {c.unit.owner_name && c.unit.owner_name !== c.reporter_name && <div className="mt-2 text-xs text-white/40">Propietario: {c.unit.owner_name}</div>}
            {!clientWa && <div className="mt-1 text-xs text-white/40">Usuario de WhatsApp: búsquelo en la app para escribirle.</div>}
            <div className="mt-3 grid grid-cols-2 gap-2">
              {clientWa && (
                <a href={clientWa} target="_blank" className="btn-wa py-2 text-xs">
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </a>
              )}
              {clientTel && (
                <a href={clientTel} className="btn-ghost py-2 text-xs">
                  <Phone className="h-3.5 w-3.5" /> Llamar
                </a>
              )}
              <CopyButton text={trackingUrl(c.public_token)} label="Enlace cliente" className="btn-ghost py-2 text-xs" />
              <a href={trackingUrl(c.public_token)} target="_blank" className="btn-ghost py-2 text-xs">
                <ExternalLink className="h-3.5 w-3.5" /> Ver como cliente
              </a>
            </div>
          </section>

          <section className="glass rounded-2xl p-5">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/45">Garantía</h2>
            <div
              className={`flex items-center gap-2 text-base font-semibold ${w.state === "vigente" ? "text-emerald-300" : w.state === "vencida" ? "text-red-300" : "text-amber-300"}`}
            >
              {w.state === "vigente" ? <ShieldCheck className="h-5 w-5" /> : w.state === "vencida" ? <ShieldAlert className="h-5 w-5" /> : <ShieldQuestion className="h-5 w-5" />}
              {WARRANTY_LABEL[w.state]}
            </div>
            <dl className="mt-3 space-y-1.5 text-sm">
              <Row k="Entrega de llaves" v={fmtDate(c.unit.delivered_at)} />
              <Row k={`Garantía ${c.discipline.name.toLowerCase()}`} v={`${c.discipline.warranty_months} meses`} />
              <Row k="Vigente hasta" v={fmtDate(w.until)} />
            </dl>
            {w.state === "sin_fecha" && (
              <Link href={`/panel/unidades?q=${encodeURIComponent(c.unit.code)}`} className="mt-3 inline-block text-xs text-amber-200 underline">
                Agregar fecha de entrega de {c.unit.code}
              </Link>
            )}
          </section>

          <section className="glass rounded-2xl p-5">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white/45">Corregir reclamo</h2>
            <form action={updateClaimAction} className="space-y-2.5">
              <input type="hidden" name="claim_id" value={c.id} />
              <select name="discipline_id" defaultValue={c.discipline_id} className="field-dark py-2 text-sm">
                {disciplines.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <select name="priority" defaultValue={c.priority} className="field-dark py-2 text-sm">
                <option value="normal">Prioridad normal</option>
                <option value="urgente">Urgente</option>
              </select>
              <SubmitButton className="btn-ghost w-full py-2 text-sm">Guardar cambios</SubmitButton>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-white/45">{k}</dt>
      <dd className="text-right text-white/85">{v}</dd>
    </div>
  );
}

function StatusButton({ id, status, label, icon }: { id: string; status: string; label: string; icon: React.ReactNode }) {
  return (
    <form action={statusAction}>
      <input type="hidden" name="claim_id" value={id} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton className="btn-ghost w-full py-2 text-xs" pendingText="…">
        {icon} {label}
      </SubmitButton>
    </form>
  );
}

function RejectForm({ claimId }: { claimId: string }) {
  return (
    <details className="mt-3">
      <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-white/45 hover:text-white">
        <Ban className="h-3.5 w-3.5" /> No procede (fuera de garantía, mal uso, duplicado)
      </summary>
      <form action={statusAction} className="mt-2 space-y-2">
        <input type="hidden" name="claim_id" value={claimId} />
        <input type="hidden" name="status" value="no_procede" />
        <textarea name="reason" required rows={2} className="field-dark text-sm" placeholder="Motivo (se le envía al cliente)" />
        <SubmitButton className="btn-danger w-full py-2 text-xs">Marcar no procede y avisar</SubmitButton>
      </form>
    </details>
  );
}

function Gallery({ files, empty }: { files: ClaimFile[]; empty?: string }) {
  if (!files.length) return empty ? <p className="mt-4 text-sm text-white/35">{empty}</p> : null;
  return (
    <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
      {files.map((f) => (
        <a key={f.id} href={f.url} target="_blank" className="block aspect-square overflow-hidden rounded-xl bg-white/5 ring-1 ring-white/10 transition hover:ring-brand-400/50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={f.url} alt="" className="h-full w-full object-cover" loading="lazy" />
        </a>
      ))}
    </div>
  );
}

function Timeline({ events }: { events: ClaimEvent[] }) {
  return (
    <ol className="relative space-y-4 border-l border-white/10 pl-5">
      {[...events].reverse().map((e) => (
        <li key={e.id} className="relative">
          <span
            className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-ink-950 ${
              e.type === "reabierto" ? "bg-amber-400" : e.type === "notificacion" || e.type === "recordatorio" ? "bg-white/25" : e.type === "objecion" ? "bg-red-400" : "bg-brand-400"
            }`}
          />
          <div className={`text-sm ${e.type === "notificacion" || e.type === "recordatorio" ? "text-white/45" : "text-white/85"}`}>{e.message}</div>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-white/35">
            {fmtDateTime(e.created_at)} · {e.actor_name || ACTOR[e.actor]}
            {!e.public && <span className="rounded bg-white/[0.07] px-1">interno</span>}
          </div>
        </li>
      ))}
    </ol>
  );
}

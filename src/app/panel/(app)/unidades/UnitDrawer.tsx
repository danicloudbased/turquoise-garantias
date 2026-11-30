import { AlertTriangle, ChevronRight, ClipboardPlus, KeyRound, Mail, MessageCircle, Phone, QrCode, Star, Trash2, X } from "lucide-react";
import Link from "next/link";
import { ConfirmSubmit } from "@/components/client-bits";
import { DisciplineIcon } from "@/components/DisciplineIcon";
import { SlaDot, StatusPill } from "@/components/Status";
import { OPEN_STATUSES } from "@/lib/constants";
import { claimCode, fmtDate, prettyPhone, telLink, waLink } from "@/lib/format";
import { getSla, slaLabel } from "@/lib/sla";
import type { ClaimFull, Discipline, Unit, UnitContact } from "@/lib/types";
import { DELIVERY, LANGUAGES, missingData, OCCUPANCY, ROLES } from "@/lib/units";
import { getWarranty } from "@/lib/warranty";
import { deleteContactAction } from "./actions";
import { ContactForm, DrawerBehavior, UnitDetailsForm } from "./UnitForms";

function remaining(until: Date, now: Date) {
  const days = Math.ceil((until.getTime() - now.getTime()) / 86_400_000);
  if (days < 0) return { text: "Vencida", tone: "text-white/40" };
  if (days <= 60) return { text: `Quedan ${days} día(s)`, tone: "text-amber-300" };
  return { text: `Quedan ${Math.floor(days / 30.44)} meses`, tone: "text-emerald-300" };
}

function Block({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="border-t border-white/[0.06] px-5 py-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/45">{title}</h3>
        {right}
      </div>
      {children}
    </section>
  );
}

export function UnitDrawer({
  unit,
  contacts,
  claims,
  disciplines,
  closeHref,
  now,
}: {
  unit: Unit;
  contacts: UnitContact[];
  claims: ClaimFull[];
  disciplines: Discipline[];
  closeHref: string;
  now: Date;
}) {
  const open = claims.filter((c) => OPEN_STATUSES.includes(c.status));
  const past = claims.filter((c) => !OPEN_STATUSES.includes(c.status));
  const missing = missingData(unit, contacts);
  const location = unit.tower ? `Torre ${unit.tower} · Piso ${unit.floor}` : "Sin ubicar en una torre";
  const greeting = (name: string) => `Hola ${name.split(" ")[0]}, le escribimos de la administración de ${unit.code}.`;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Ficha de la unidad ${unit.code}`}>
      <DrawerBehavior closeHref={closeHref} />
      <Link href={closeHref} scroll={false} aria-label="Cerrar ficha" className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" />
      <aside className="relative flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-white/10 bg-ink-900 text-white shadow-2xl">
        {/* Encabezado */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-white/[0.06] bg-ink-900/95 px-5 py-4 backdrop-blur">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.25em] text-brand-300/80">{location}</div>
            <h2 className="mt-0.5 text-2xl font-semibold tracking-tight">{unit.code}</h2>
            <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs">
              <span className="rounded-md px-2 py-0.5" style={{ background: `${DELIVERY[unit.delivery_status].color}26`, color: DELIVERY[unit.delivery_status].color }}>
                {DELIVERY[unit.delivery_status].label}
              </span>
              {unit.occupancy && (
                <span className="rounded-md px-2 py-0.5" style={{ background: `${OCCUPANCY[unit.occupancy].color}26`, color: OCCUPANCY[unit.occupancy].color }}>
                  {OCCUPANCY[unit.occupancy].label}
                </span>
              )}
              {unit.key_in_office && (
                <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.06] px-2 py-0.5 text-white/70">
                  <KeyRound className="h-3 w-3" /> Llave en oficina
                </span>
              )}
            </div>
          </div>
          <Link href={closeHref} scroll={false} className="rounded-xl p-2 text-white/50 hover:bg-white/5 hover:text-white" aria-label="Cerrar">
            <X className="h-5 w-5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2 px-5 py-4">
          <a href={`/reclamo?u=${encodeURIComponent(unit.code)}&origen=panel`} target="_blank" className="btn-brand py-2 text-sm">
            <ClipboardPlus className="h-4 w-4" /> Registrar reclamo
          </a>
          <a href={`/panel/qr?u=${encodeURIComponent(unit.code)}`} target="_blank" className="btn-ghost py-2 text-sm">
            <QrCode className="h-4 w-4" /> QR del apto
          </a>
        </div>

        {missing.length > 0 && (
          <div className="mx-5 mb-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3 text-sm text-amber-100">
            <div className="mb-1 flex items-center gap-2 font-semibold text-amber-200">
              <AlertTriangle className="h-4 w-4" /> Datos incompletos
            </div>
            <ul className="list-inside list-disc text-amber-100/80">
              {missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Contactos */}
        <Block title={`Contactos (${contacts.length})`}>
          <div className="space-y-2.5">
            {contacts.map((c) => {
              const wa = waLink(c.phone, greeting(c.name));
              const tel = telLink(c.phone);
              return (
                <div key={c.id} className="rounded-xl bg-white/[0.04]">
                  <div className="p-3.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-semibold">
                        {c.is_primary && <Star className="h-3.5 w-3.5 shrink-0 fill-amber-300 text-amber-300" aria-label="Contacto principal" />}
                        <span className="truncate">{c.name}</span>
                      </div>
                      <div className="text-xs text-white/50">
                        {ROLES[c.role]} · {LANGUAGES[c.language]}
                        {c.is_primary ? " · Principal" : ""}
                      </div>
                      <div className="mt-1 text-sm text-white/60">{[prettyPhone(c.phone), c.email].filter(Boolean).join(" · ") || <span className="text-amber-300">Sin teléfono ni correo</span>}</div>
                      {c.notes && <div className="mt-1 text-xs text-white/40">{c.notes}</div>}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {wa && (
                        <a href={wa} target="_blank" className="btn-wa px-3 py-1.5 text-xs">
                          <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                        </a>
                      )}
                      {tel && (
                        <a href={tel} className="btn-ghost px-3 py-1.5 text-xs">
                          <Phone className="h-3.5 w-3.5" /> Llamar
                        </a>
                      )}
                      {c.email && (
                        <a href={`mailto:${c.email}`} className="btn-ghost px-3 py-1.5 text-xs">
                          <Mail className="h-3.5 w-3.5" /> Correo
                        </a>
                      )}
                      {c.phone && !wa && <span className="self-center text-xs text-white/40">Usuario de WhatsApp: búsquelo en la app.</span>}
                    </div>
                  </div>
                  <details className="border-t border-white/[0.06]">
                    <summary className="cursor-pointer list-none px-3.5 py-2 text-xs font-medium text-brand-300">Editar contacto</summary>
                    <div className="space-y-3 px-3.5 pb-3.5">
                      <ContactForm unitId={unit.id} contact={c} />
                      <form action={deleteContactAction}>
                        <input type="hidden" name="id" value={c.id} />
                        <ConfirmSubmit message={`¿Eliminar a ${c.name} de los contactos de ${unit.code}?`} className="btn-danger px-3 py-1.5 text-xs">
                          <Trash2 className="h-3.5 w-3.5" /> Eliminar contacto
                        </ConfirmSubmit>
                      </form>
                    </div>
                  </details>
                </div>
              );
            })}
            <details className="rounded-xl border border-dashed border-white/10" open={contacts.length === 0}>
              <summary className="cursor-pointer list-none px-3.5 py-2.5 text-sm font-medium text-brand-300">+ Agregar contacto</summary>
              <div className="px-3.5 pb-3.5">
                <ContactForm unitId={unit.id} onlyOne={contacts.length === 0} />
              </div>
            </details>
          </div>
        </Block>

        {/* Entrega y garantía */}
        <Block title="Garantía por disciplina" right={<span className="text-xs text-white/45">{unit.delivered_at ? `Entrega: ${fmtDate(unit.delivered_at)}` : "Sin fecha de entrega"}</span>}>
          {unit.delivered_at ? (
            <ul className="divide-y divide-white/[0.05] overflow-hidden rounded-xl bg-white/[0.03]">
              {disciplines.map((d) => {
                const w = getWarranty(unit.delivered_at, d.warranty_months, now);
                const r = w.until ? remaining(w.until, now) : null;
                return (
                  <li key={d.id} className="flex items-center gap-3 px-3.5 py-2.5 text-sm">
                    <DisciplineIcon icon={d.icon} className="h-4 w-4 shrink-0" style={{ color: d.color }} />
                    <span className="min-w-0 flex-1 truncate text-white/80">{d.name}</span>
                    <span className="hidden text-xs text-white/35 sm:inline">{w.until ? `hasta ${fmtDate(w.until)}` : ""}</span>
                    <span className={`shrink-0 text-xs font-medium ${r?.tone}`}>{r?.text}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-amber-300">Agregue la fecha de entrega abajo: desde ahí corre la garantía.</p>
          )}
        </Block>

        {/* Unidad */}
        <Block title="Entrega, ocupación y acceso">
          <UnitDetailsForm unit={unit} />
        </Block>

        {/* Reclamos */}
        <Block title={`Reclamos abiertos (${open.length})`}>
          {open.length ? (
            <ul className="space-y-2">
              {open.map((c) => {
                const sla = getSla(c, now);
                return (
                  <li key={c.id}>
                    <Link href={`/panel/reclamos/${c.id}`} className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-3 hover:bg-white/[0.07]">
                      <SlaDot info={sla} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-sm font-semibold">
                          {claimCode(c.number)} <span className="truncate font-normal text-white/60">{c.discipline.name}</span>
                        </div>
                        <div className="truncate text-xs text-white/45">{c.description}</div>
                        <div className="mt-1 text-[11px] text-white/40">{slaLabel(sla, now)}</div>
                      </div>
                      <StatusPill status={c.status} />
                      <ChevronRight className="h-4 w-4 shrink-0 text-white/30" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-white/40">No hay reclamos abiertos.</p>
          )}
        </Block>

        <Block title={`Historial (${past.length})`}>
          {past.length ? (
            <ul className="divide-y divide-white/[0.05] overflow-hidden rounded-xl bg-white/[0.03]">
              {past.map((c) => (
                <li key={c.id}>
                  <Link href={`/panel/reclamos/${c.id}`} className="flex items-center gap-3 px-3.5 py-2.5 text-sm hover:bg-white/[0.04]">
                    <span className="font-semibold">{claimCode(c.number)}</span>
                    <span className="min-w-0 flex-1 truncate text-white/60">{c.discipline.name}</span>
                    <span className="text-xs text-white/40">{fmtDate(c.closed_at || c.created_at)}</span>
                    <StatusPill status={c.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-white/40">Sin reclamos anteriores.</p>
          )}
        </Block>
      </aside>
    </div>
  );
}

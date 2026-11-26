import { KeyRound, MessageCircle, Plus, Zap } from "lucide-react";
import type { Metadata } from "next";
import { CopyButton, SubmitButton } from "@/components/client-bits";
import { DisciplineBadge } from "@/components/DisciplineIcon";
import { regenerateTokenAction, saveContractorAction, saveDisciplineAction } from "@/app/panel/actions";
import { requireStaff } from "@/lib/auth";
import { OPEN_STATUSES, PROJECT_NAME } from "@/lib/constants";
import { listContractors, listDisciplines } from "@/lib/data";
import { prettyPhone, waLink } from "@/lib/format";
import { portalUrl } from "@/lib/links";
import { getSla } from "@/lib/sla";
import { db } from "@/lib/supabase/admin";
import type { Contractor } from "@/lib/types";

export const metadata: Metadata = { title: "Contratistas" };

export default async function ContratistasPage() {
  await requireStaff();
  const [disciplines, contractors, { data: open }] = await Promise.all([
    listDisciplines(),
    listContractors(),
    db().from("claims").select("contractor_id,status,priority,status_changed_at,visit_at").in("status", OPEN_STATUSES),
  ]);
  const load = new Map<string, { open: number; overdue: number }>();
  for (const c of open || []) {
    if (!c.contractor_id) continue;
    const l = load.get(c.contractor_id) || { open: 0, overdue: 0 };
    l.open++;
    if (getSla(c).level === "vencido") l.overdue++;
    load.set(c.contractor_id, l);
  }
  const active = contractors.filter((c) => c.active);

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Contratistas y garantías</h1>
        <p className="mt-1 text-sm text-white/50">Cada disciplina tiene su contratista de garantía y su plazo en meses desde la entrega de llaves.</p>
      </div>

      {/* Disciplinas */}
      <section className="glass overflow-hidden rounded-2xl">
        <div className="hidden grid-cols-[1.6fr_1.6fr_0.7fr_1fr_0.6fr_auto] gap-3 border-b border-white/[0.06] px-5 py-3 text-[11px] font-medium uppercase tracking-wider text-white/40 md:grid">
          <span>Disciplina</span>
          <span>Contratista de garantía</span>
          <span>Meses</span>
          <span title="Si está activo, el reclamo va directo al contratista sin pasar por la administración (solo si está en garantía)">Envío automático</span>
          <span>Activa</span>
          <span />
        </div>
        {disciplines.map((d) => (
          <form key={d.id} action={saveDisciplineAction} className="grid grid-cols-2 items-center gap-3 border-b border-white/[0.04] px-5 py-3 last:border-0 md:grid-cols-[1.6fr_1.6fr_0.7fr_1fr_0.6fr_auto]">
            <input type="hidden" name="id" value={d.id} />
            <div className="col-span-2 flex items-center gap-3 md:col-span-1">
              <DisciplineBadge icon={d.icon} color={d.color} size="sm" />
              <span className="text-sm font-medium text-white">{d.name}</span>
            </div>
            <select name="contractor_id" defaultValue={d.contractor_id || ""} className="field-dark col-span-2 py-2 text-sm md:col-span-1">
              <option value="">— Sin contratista —</option>
              {active.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input name="warranty_months" type="number" min={0} max={240} defaultValue={d.warranty_months} className="field-dark py-2 text-sm" />
            <label className="flex items-center gap-2 text-xs text-white/60">
              <input type="checkbox" name="auto_dispatch" defaultChecked={d.auto_dispatch} className="h-4 w-4 accent-teal-400" />
              <Zap className="h-3.5 w-3.5 text-amber-300" /> Directo
            </label>
            <label className="flex items-center gap-2 text-xs text-white/60">
              <input type="checkbox" name="active" defaultChecked={d.active} className="h-4 w-4 accent-teal-400" /> Sí
            </label>
            <SubmitButton className="btn-ghost py-1.5 text-xs" pendingText="…">
              Guardar
            </SubmitButton>
          </form>
        ))}
      </section>
      <p className="-mt-5 text-xs text-white/40">
        <Zap className="inline h-3 w-3 text-amber-300" /> <b>Directo</b>: el reclamo se envía al contratista en cuanto el cliente lo reporta, sin esperar a la administración (solo si la unidad está en garantía). Útil
        para A/A o electrodomésticos.
      </p>

      {/* Contratistas */}
      <section>
        <h2 className="mb-3 text-lg font-semibold">Empresas</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {contractors.map((c) => (
            <ContractorCard key={c.id} c={c} load={load.get(c.id)} disciplines={disciplines.filter((d) => d.contractor_id === c.id).map((d) => d.name)} />
          ))}
          <form action={saveContractorAction} className="glass space-y-3 rounded-2xl border-dashed p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Plus className="h-4 w-4" /> Nuevo contratista
            </div>
            <ContractorFields />
            <SubmitButton className="btn-brand w-full">Agregar contratista</SubmitButton>
          </form>
        </div>
      </section>
    </div>
  );
}

function ContractorFields({ c }: { c?: Contractor }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      <input name="name" required defaultValue={c?.name} placeholder="Empresa *" className="field-dark col-span-2 py-2 text-sm" />
      <input name="contact_name" defaultValue={c?.contact_name || ""} placeholder="Persona de contacto" className="field-dark py-2 text-sm" />
      <input name="phone" defaultValue={c?.phone || ""} placeholder="WhatsApp" className="field-dark py-2 text-sm" />
      <input name="email" type="email" defaultValue={c?.email || ""} placeholder="Correo (recibe los avisos)" className="field-dark col-span-2 py-2 text-sm" />
      <input name="notes" defaultValue={c?.notes || ""} placeholder="Notas (contrato, vigencia, condiciones)" className="field-dark col-span-2 py-2 text-sm" />
    </div>
  );
}

function ContractorCard({ c, load, disciplines }: { c: Contractor; load?: { open: number; overdue: number }; disciplines: string[] }) {
  const url = portalUrl(c.access_token);
  const msg = `Hola${c.contact_name ? ` ${c.contact_name}` : ""}, este es su portal de reclamos de garantía de ${PROJECT_NAME}. Ahí verá cada reclamo asignado con fotos y contacto del cliente, y puede registrar la visita y marcarlo resuelto. Guárdelo:\n${url}`;
  const wa = waLink(c.phone, msg);
  return (
    <div className={`glass rounded-2xl p-5 ${c.active ? "" : "opacity-60"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-base font-semibold text-white">{c.name}</div>
          <div className="truncate text-xs text-white/50">{[c.contact_name, prettyPhone(c.phone), c.email].filter(Boolean).join(" · ") || "Sin contacto"}</div>
          {c.phone && !wa && <div className="text-[11px] text-white/40">Usuario de WhatsApp: búsquelo en la app para enviarle el portal.</div>}
          {disciplines.length > 0 && <div className="mt-1 text-xs text-brand-300/80">{disciplines.join(" · ")}</div>}
        </div>
        <div className="tabular shrink-0 text-right">
          <div className="text-2xl font-semibold text-white">{load?.open ?? 0}</div>
          <div className={`text-[11px] ${load?.overdue ? "font-semibold text-red-300" : "text-white/40"}`}>{load?.overdue ? `${load.overdue} vencidos` : "abiertos"}</div>
        </div>
      </div>
      {!c.email && <p className="mt-3 rounded-lg bg-amber-400/10 px-2.5 py-1.5 text-xs text-amber-200">Sin correo: no recibirá avisos automáticos. Use WhatsApp.</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <CopyButton text={url} label="Copiar portal" className="btn-ghost py-1.5 text-xs" />
        {wa && (
          <a href={wa} target="_blank" className="btn-wa py-1.5 text-xs">
            <MessageCircle className="h-3.5 w-3.5" /> Enviar portal
          </a>
        )}
        <a href={url} target="_blank" className="btn-ghost py-1.5 text-xs">
          Ver portal
        </a>
      </div>
      <details className="mt-4 border-t border-white/[0.06] pt-3">
        <summary className="cursor-pointer text-xs font-medium text-white/50 hover:text-white">Editar</summary>
        <form action={saveContractorAction} className="mt-3 space-y-3">
          <input type="hidden" name="id" value={c.id} />
          <ContractorFields c={c} />
          <input type="hidden" name="active" value="off" />
          <label className="flex items-center gap-2 text-xs text-white/60">
            <input type="checkbox" name="active" defaultChecked={c.active} className="accent-teal-400" /> Activo
          </label>
          <SubmitButton className="btn-ghost w-full py-2 text-sm">Guardar</SubmitButton>
        </form>
        <form action={regenerateTokenAction} className="mt-2">
          <input type="hidden" name="id" value={c.id} />
          <SubmitButton className="flex items-center gap-1.5 text-xs text-white/40 hover:text-red-300" pendingText="…">
            <KeyRound className="h-3.5 w-3.5" /> Cambiar enlace del portal (el anterior deja de funcionar)
          </SubmitButton>
        </form>
      </details>
    </div>
  );
}

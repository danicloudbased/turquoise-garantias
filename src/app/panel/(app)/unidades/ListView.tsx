import { QrCode } from "lucide-react";
import Link from "next/link";
import { saveUnitAction } from "@/app/panel/actions";
import { SubmitButton } from "@/components/client-bits";
import { fmtDate, prettyPhone } from "@/lib/format";
import type { Unit } from "@/lib/types";
import { DELIVERY } from "@/lib/units";

/** Vista de lista (la original), como alternativa al directorio por torres. */
export function ListView({ units, counts, term }: { units: Unit[]; counts: Map<string, { open: number; total: number }>; term?: string }) {
  return (
    <div className="glass overflow-hidden rounded-2xl">
      <div className="hidden grid-cols-[0.8fr_1.6fr_1.1fr_1.6fr_1fr_0.7fr_auto] gap-3 border-b border-white/[0.06] px-5 py-3 text-[11px] font-medium uppercase tracking-wider text-white/40 md:grid">
        <span>Unidad</span>
        <span>Propietario</span>
        <span>Teléfono</span>
        <span>Correo</span>
        <span>Entrega</span>
        <span>Reclamos</span>
        <span />
      </div>
      {units.map((u) => {
        const n = counts.get(u.id);
        return (
          <details key={u.id} className="group border-b border-white/[0.04] last:border-0" open={!!term && units.length === 1}>
            <summary className="grid cursor-pointer list-none grid-cols-2 gap-x-3 gap-y-1 px-5 py-3 text-sm hover:bg-white/[0.03] md:grid-cols-[0.8fr_1.6fr_1.1fr_1.6fr_1fr_0.7fr_auto] md:items-center">
              <span className="font-semibold text-white">{u.code}</span>
              <span className="truncate text-white/75">{u.owner_name || <span className="text-white/30">—</span>}</span>
              <span className="text-white/55">{prettyPhone(u.owner_phone) || "—"}</span>
              <span className="truncate text-white/55">{u.owner_email || "—"}</span>
              <span className={u.delivered_at ? "text-white/75" : "text-amber-300"}>
                {u.delivered_at ? fmtDate(u.delivered_at) : DELIVERY[u.delivery_status]?.label ?? "Sin fecha"}
              </span>
              <span className="tabular text-white/60">
                {n ? (
                  <>
                    <b className={n.open ? "text-white" : ""}>{n.open}</b> / {n.total}
                  </>
                ) : (
                  "—"
                )}
              </span>
              <span className="text-xs text-brand-300 group-open:hidden">Editar</span>
            </summary>
            <form action={saveUnitAction} className="grid gap-2.5 bg-white/[0.02] px-5 pb-4 pt-2 sm:grid-cols-6">
              <input type="hidden" name="id" value={u.id} />
              <input name="owner_name" defaultValue={u.owner_name || ""} placeholder="Propietario" className="field-dark py-2 text-sm sm:col-span-2" />
              <input name="owner_phone" defaultValue={u.owner_phone || ""} placeholder="Teléfono o @usuario" className="field-dark py-2 text-sm" />
              <input name="owner_email" defaultValue={u.owner_email || ""} placeholder="Correo" className="field-dark py-2 text-sm sm:col-span-2" />
              <input name="delivered_at" type="date" defaultValue={u.delivered_at || ""} className="field-dark py-2 text-sm [color-scheme:dark]" />
              <input name="notes" defaultValue={u.notes || ""} placeholder="Notas" className="field-dark py-2 text-sm sm:col-span-3" />
              <SubmitButton className="btn-brand py-2 text-sm">Guardar</SubmitButton>
              <Link href={`/panel/unidades?vista=lista&u=${encodeURIComponent(u.code)}`} scroll={false} className="btn-ghost py-2 text-sm">
                Ficha completa
              </Link>
              <Link href={`/panel/qr?u=${encodeURIComponent(u.code)}`} target="_blank" className="btn-ghost py-2 text-sm">
                <QrCode className="h-4 w-4" /> QR del apto
              </Link>
            </form>
          </details>
        );
      })}
      {units.length === 0 && <div className="py-12 text-center text-sm text-white/40">Sin resultados</div>}
    </div>
  );
}

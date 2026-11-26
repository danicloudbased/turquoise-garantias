import { QrCode, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { saveUnitAction } from "@/app/panel/actions";
import { SubmitButton } from "@/components/client-bits";
import { requireStaff } from "@/lib/auth";
import { OPEN_STATUSES } from "@/lib/constants";
import { listUnits } from "@/lib/data";
import { fmtDate, prettyPhone } from "@/lib/format";
import { db } from "@/lib/supabase/admin";
import { ImportUnits } from "./ImportUnits";

export const metadata: Metadata = { title: "Unidades" };

export default async function UnidadesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireStaff();
  const { q } = await searchParams;
  const [units, { data: claims }] = await Promise.all([listUnits(), db().from("claims").select("unit_id,status").limit(10000)]);
  const counts = new Map<string, { open: number; total: number }>();
  for (const c of claims || []) {
    const x = counts.get(c.unit_id) || { open: 0, total: 0 };
    x.total++;
    if (OPEN_STATUSES.includes(c.status)) x.open++;
    counts.set(c.unit_id, x);
  }
  const term = q?.trim().toLowerCase();
  const shown = term ? units.filter((u) => `${u.code} ${u.owner_name ?? ""}`.toLowerCase().includes(term)) : units;
  const undated = units.filter((u) => !u.delivered_at).length;

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Unidades</h1>
          <p className="mt-1 text-sm text-white/50">
            {units.length} unidades · {undated > 0 ? <span className="text-amber-300">{undated} sin fecha de entrega (no se puede validar su garantía)</span> : "todas con fecha de entrega"}
          </p>
        </div>
        <form className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
          <input name="q" defaultValue={q} placeholder="Buscar unidad o propietario" className="field-dark w-64 py-2 pl-9 text-sm" />
        </form>
      </div>

      <ImportUnits open={units.length === 0} />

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
        {shown.map((u) => {
          const n = counts.get(u.id);
          return (
            <details key={u.id} className="group border-b border-white/[0.04] last:border-0" open={!!term && shown.length === 1}>
              <summary className="grid cursor-pointer list-none grid-cols-2 gap-x-3 gap-y-1 px-5 py-3 text-sm hover:bg-white/[0.03] md:grid-cols-[0.8fr_1.6fr_1.1fr_1.6fr_1fr_0.7fr_auto] md:items-center">
                <span className="font-semibold text-white">{u.code}</span>
                <span className="truncate text-white/75">{u.owner_name || <span className="text-white/30">—</span>}</span>
                <span className="text-white/55">{prettyPhone(u.owner_phone) || "—"}</span>
                <span className="truncate text-white/55">{u.owner_email || "—"}</span>
                <span className={u.delivered_at ? "text-white/75" : "text-amber-300"}>{u.delivered_at ? fmtDate(u.delivered_at) : "Sin fecha"}</span>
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
                <input name="owner_phone" defaultValue={u.owner_phone || ""} placeholder="Teléfono" className="field-dark py-2 text-sm" />
                <input name="owner_email" defaultValue={u.owner_email || ""} placeholder="Correo" className="field-dark py-2 text-sm sm:col-span-2" />
                <input name="delivered_at" type="date" defaultValue={u.delivered_at || ""} className="field-dark py-2 text-sm [color-scheme:dark]" />
                <input name="notes" defaultValue={u.notes || ""} placeholder="Notas" className="field-dark py-2 text-sm sm:col-span-4" />
                <SubmitButton className="btn-brand py-2 text-sm">Guardar</SubmitButton>
                <Link href={`/panel/qr?u=${encodeURIComponent(u.code)}`} target="_blank" className="btn-ghost py-2 text-sm">
                  <QrCode className="h-4 w-4" /> QR del apto
                </Link>
              </form>
            </details>
          );
        })}
        {shown.length === 0 && <div className="py-12 text-center text-sm text-white/40">{units.length ? "Sin resultados" : "Aún no hay unidades. Cárguelas desde Excel arriba."}</div>}
      </div>
    </div>
  );
}

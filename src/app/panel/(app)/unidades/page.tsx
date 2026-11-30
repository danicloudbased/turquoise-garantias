import { AlertTriangle, Download, LayoutGrid, List, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { OPEN_STATUSES } from "@/lib/constants";
import { getUnitByCode, listDisciplines, listUnitClaims, listUnitContacts, listUnits } from "@/lib/data";
import { getSla } from "@/lib/sla";
import { db } from "@/lib/supabase/admin";
import type { ClaimStatus, Priority, UnitContact } from "@/lib/types";
import { LAYERS, missingData, type DirectoryCell, type Layer } from "@/lib/units";
import { Directory } from "./Directory";
import { ImportUnits } from "./ImportUnits";
import { ListView } from "./ListView";
import { UnitDrawer } from "./UnitDrawer";

export const metadata: Metadata = { title: "Directorio de unidades" };

type Params = { q?: string; vista?: string; capa?: string; u?: string };

export default async function UnidadesPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireStaff();
  const sp = await searchParams;
  const now = new Date();
  const list = sp.vista === "lista";
  const layer: Layer = LAYERS.some((l) => l.id === sp.capa) ? (sp.capa as Layer) : "entrega";

  const [units, { data: claims }, contactsRes] = await Promise.all([
    listUnits(),
    db().from("claims").select("unit_id,status,priority,status_changed_at,visit_at").limit(10000),
    listUnitContacts().then(
      (data) => ({ data, error: null as string | null }),
      (e: Error) => ({ data: [] as UnitContact[], error: e.message }),
    ),
  ]);
  // Si todavía no se corrió la migración 0002, la página sigue funcionando y avisa.
  const needsMigration = !!contactsRes.error || (units.length > 0 && !("delivery_status" in units[0]));

  const contactsByUnit = new Map<string, UnitContact[]>();
  for (const c of contactsRes.data) contactsByUnit.set(c.unit_id, [...(contactsByUnit.get(c.unit_id) || []), c]);

  const counts = new Map<string, { open: number; total: number; overdue: number }>();
  for (const c of (claims || []) as { unit_id: string; status: ClaimStatus; priority: Priority; status_changed_at: string; visit_at: string | null }[]) {
    const x = counts.get(c.unit_id) || { open: 0, total: 0, overdue: 0 };
    x.total++;
    if (OPEN_STATUSES.includes(c.status)) {
      x.open++;
      if (getSla(c, now).level === "vencido") x.overdue++;
    }
    counts.set(c.unit_id, x);
  }

  const cells: DirectoryCell[] = units.map((u) => {
    const cs = contactsByUnit.get(u.id) || [];
    const n = counts.get(u.id);
    return {
      id: u.id,
      code: u.code,
      tower: u.tower ?? null,
      floor: u.floor ?? null,
      position: u.position ?? null,
      name: u.owner_name,
      delivery_status: u.delivery_status ?? "por_entregar",
      occupancy: u.occupancy ?? null,
      open: n?.open ?? 0,
      overdue: n?.overdue ?? 0,
      missing: needsMigration ? 0 : missingData(u, cs).length,
      search: [u.code, u.owner_name, ...cs.map((c) => c.name)].filter(Boolean).join(" "),
    };
  });

  const term = sp.q?.trim().toLowerCase();
  const listed = term ? units.filter((u) => cells.find((c) => c.id === u.id)!.search.toLowerCase().includes(term)) : units;
  const undated = units.filter((u) => !u.delivered_at && u.delivery_status !== "disponible").length;

  // Ficha lateral (?u=A-101)
  const selected = sp.u && !needsMigration ? await getUnitByCode(sp.u) : null;
  const [selContacts, selClaims, disciplines] = selected
    ? await Promise.all([listUnitContacts(selected.id), listUnitClaims(selected.id), listDisciplines(true)])
    : [[], [], []];
  const closeParams = new URLSearchParams();
  if (sp.capa && layer !== "entrega") closeParams.set("capa", layer);
  if (sp.q) closeParams.set("q", sp.q);
  if (list) closeParams.set("vista", "lista");
  const closeHref = `/panel/unidades${closeParams.size ? `?${closeParams}` : ""}`;

  const viewHref = (v: "directorio" | "lista") => {
    const p = new URLSearchParams();
    if (v === "lista") p.set("vista", "lista");
    if (sp.q) p.set("q", sp.q);
    return `/panel/unidades${p.size ? `?${p}` : ""}`;
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Directorio de unidades</h1>
          <p className="mt-1 text-sm text-white/50">
            {units.length} unidades ·{" "}
            {undated > 0 ? <span className="text-amber-300">{undated} sin fecha de entrega (no se puede validar su garantía)</span> : "todas con fecha de entrega"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-white/[0.04] p-1">
            <Link href={viewHref("directorio")} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm ${!list ? "bg-white/10 text-white" : "text-white/55 hover:text-white"}`}>
              <LayoutGrid className="h-4 w-4" /> Torres
            </Link>
            <Link href={viewHref("lista")} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm ${list ? "bg-white/10 text-white" : "text-white/55 hover:text-white"}`}>
              <List className="h-4 w-4" /> Lista
            </Link>
          </div>
          <a href="/panel/unidades/exportar" className="btn-ghost py-2 text-sm" download>
            <Download className="h-4 w-4" /> Exportar CSV
          </a>
        </div>
      </div>

      {needsMigration && (
        <div className="glass flex items-start gap-3 rounded-2xl border-amber-400/20 bg-amber-400/[0.06] p-4 text-sm text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div>
            <b className="text-amber-200">Falta actualizar la base de datos.</b> Corra <code className="rounded bg-black/30 px-1">supabase/migrations/0002_directorio.sql</code> en Supabase → SQL
            Editor para activar el directorio por torres, los contactos y la ficha de cada unidad.
          </div>
        </div>
      )}

      <ImportUnits open={units.length === 0} />

      {list || needsMigration ? (
        <>
          <form className="relative">
            {list && <input type="hidden" name="vista" value="lista" />}
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
            <input name="q" defaultValue={sp.q} placeholder="Buscar unidad o nombre" className="field-dark w-full py-2 pl-9 text-sm sm:w-72" />
          </form>
          <ListView units={listed} counts={counts} term={term} />
        </>
      ) : (
        <Directory cells={cells} initialLayer={layer} initialQuery={sp.q ?? ""} selected={selected?.code} />
      )}

      {selected && (
        <UnitDrawer unit={selected} contacts={selContacts} claims={selClaims} disciplines={disciplines} closeHref={closeHref} now={now} />
      )}
    </div>
  );
}

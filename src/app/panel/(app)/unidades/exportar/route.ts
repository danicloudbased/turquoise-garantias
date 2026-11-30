import { requireStaff } from "@/lib/auth";
import { listUnits } from "@/lib/data";
import { csvCell, UNIT_COLUMNS } from "@/lib/unit-import";
import { DELIVERY, OCCUPANCY } from "@/lib/units";
import type { Unit } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Fecha en día/mes/año, como la lee la importación. */
const dmy = (iso: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");

const VALUE: Record<string, (u: Unit) => string> = {
  code: (u) => u.code,
  owner_name: (u) => u.owner_name ?? "",
  owner_phone: (u) => u.owner_phone ?? "",
  owner_email: (u) => u.owner_email ?? "",
  delivered_at: (u) => dmy(u.delivered_at),
  delivery_status: (u) => DELIVERY[u.delivery_status]?.label ?? "",
  occupancy: (u) => (u.occupancy ? OCCUPANCY[u.occupancy].label : ""),
  key_in_office: (u) => (u.key_in_office ? "Sí" : "No"),
  access_notes: (u) => u.access_notes ?? "",
  notes: (u) => u.notes ?? "",
};

/** CSV con las mismas columnas que acepta "Cargar desde Excel" (sin datos financieros). */
export async function GET() {
  await requireStaff();
  const units = await listUnits();
  const lines = [
    UNIT_COLUMNS.map((c) => csvCell(c.title)).join(","),
    ...units.map((u) => UNIT_COLUMNS.map((c) => csvCell(VALUE[c.field](u))).join(",")),
  ];
  const today = new Date(Date.now() - 4 * 3_600_000).toISOString().slice(0, 10);
  // BOM para que Excel abra bien las tildes.
  return new Response(`﻿${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="unidades-${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

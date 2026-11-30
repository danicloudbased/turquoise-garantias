/**
 * Columnas del Excel/CSV de unidades. La importación las reconoce por título (en cualquier orden)
 * y la exportación usa los mismos títulos, para que un CSV exportado se pueda volver a importar.
 */
import type { DeliveryStatus, Occupancy } from "./types";

export type UnitField =
  | "code"
  | "owner_name"
  | "owner_phone"
  | "owner_email"
  | "delivered_at"
  | "delivery_status"
  | "occupancy"
  | "key_in_office"
  | "access_notes"
  | "notes";

export const UNIT_COLUMNS: { field: UnitField; title: string; aliases: string[] }[] = [
  { field: "code", title: "Unidad", aliases: ["unidad", "apto", "apartamento", "codigo", "unit", "code"] },
  { field: "owner_name", title: "Propietario", aliases: ["propietario", "nombre", "full_name", "name", "owner"] },
  { field: "owner_phone", title: "Teléfono", aliases: ["telefono", "whatsapp", "celular", "phone", "tel"] },
  { field: "owner_email", title: "Correo", aliases: ["correo", "email", "e-mail", "mail"] },
  { field: "delivered_at", title: "Fecha de entrega", aliases: ["fecha de entrega", "fecha entrega", "entrega", "fecha", "delivered_at"] },
  { field: "delivery_status", title: "Estado de entrega", aliases: ["estado de entrega", "estado", "status", "delivery_status"] },
  { field: "occupancy", title: "Ocupación", aliases: ["ocupacion", "occupancy"] },
  { field: "key_in_office", title: "Llave en oficina", aliases: ["llave en oficina", "llave", "key", "key_in_office"] },
  { field: "access_notes", title: "Notas de acceso", aliases: ["notas de acceso", "acceso", "access_notes"] },
  { field: "notes", title: "Notas", aliases: ["notas", "notes", "observaciones"] },
];

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

/** Separa filas y celdas respetando comillas (Excel pega con tabuladores; CSV con coma o punto y coma). */
export function parseTable(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? "";
  const sep = first.includes("\t") ? "\t" : first.split(";").length > first.split(",").length ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell.trim() === "") {
      quoted = true;
      cell = "";
    } else if (ch === sep) {
      row.push(cell.trim());
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c));
}

/** Devuelve el índice de columna de cada campo. Sin fila de títulos se usa el orden de UNIT_COLUMNS. */
export function mapColumns(firstRow: string[]): { map: Partial<Record<UnitField, number>>; hasHeader: boolean } {
  const map: Partial<Record<UnitField, number>> = {};
  firstRow.forEach((h, i) => {
    const f = fold(h);
    const col = UNIT_COLUMNS.find((c) => c.aliases.includes(f));
    if (col && map[col.field] === undefined) map[col.field] = i;
  });
  if (map.code !== undefined) return { map, hasHeader: true };
  return { map: Object.fromEntries(UNIT_COLUMNS.map((c, i) => [c.field, i])), hasHeader: false };
}

export function parseDeliveryStatus(v: string): DeliveryStatus | null {
  const f = fold(v);
  if (!f) return null;
  if (f.startsWith("entregad")) return "entregada";
  if (f.startsWith("pendiente") || f.startsWith("por entregar") || f === "por_entregar") return "por_entregar";
  if (f.startsWith("disponible")) return "disponible";
  return null;
}

export function parseOccupancy(v: string): Occupancy | null {
  const f = fold(v).replace(/_/g, " ");
  if (!f) return null;
  if (f.includes("propiet")) return "propietario"; // "Propietario", "Vive el propietario"
  if (f.includes("corto") || f.includes("airbnb")) return "alquiler_corto";
  if (f.includes("largo") || f.startsWith("alquil") || f.startsWith("inquilino")) return "alquiler_largo";
  if (f.startsWith("vaci")) return "vacio";
  return null;
}

export function parseYesNo(v: string): boolean | null {
  const f = fold(v);
  if (!f) return null;
  if (["si", "s", "yes", "y", "x", "true", "1"].includes(f)) return true;
  if (["no", "n", "false", "0"].includes(f)) return false;
  return null;
}

/** Primer correo válido de una celda que puede traer varios ("a@x.com; b@y.com"). */
export function firstEmail(v: string): string | null {
  return (
    v
      .split(/[;,\s]+/)
      .map((e) => e.trim().toLowerCase())
      .find((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) ?? null
  );
}

/** Celda para CSV: entre comillas si hace falta. */
export function csvCell(v: string | number | boolean | null | undefined) {
  const s = v == null ? "" : String(v);
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

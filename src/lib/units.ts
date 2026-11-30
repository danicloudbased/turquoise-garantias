/**
 * Reglas del directorio de unidades (sin acceso a datos: se usa en servidor y en cliente).
 * Las torres, pisos y posiciones salen de los datos; nada está fijo aquí.
 */
import { isWaUsername, normalizePhone } from "./format";
import type { ContactLanguage, ContactRole, DeliveryStatus, Occupancy, Unit, UnitContact } from "./types";

// ─── Etiquetas ──────────────────────────────────────────────────────

export const DELIVERY: Record<DeliveryStatus, { label: string; color: string }> = {
  entregada: { label: "Entregada", color: "#22c55e" },
  por_entregar: { label: "Por entregar", color: "#f59e0b" },
  disponible: { label: "Disponible", color: "#64748b" },
};

export const OCCUPANCY: Record<Occupancy, { label: string; color: string }> = {
  propietario: { label: "Vive el propietario", color: "#2dd4bf" },
  alquiler_largo: { label: "Alquiler largo plazo", color: "#60a5fa" },
  alquiler_corto: { label: "Alquiler corto plazo", color: "#c084fc" },
  vacio: { label: "Vacío", color: "#94a3b8" },
};

export const ROLES: Record<ContactRole, string> = {
  propietario: "Propietario",
  copropietario: "Copropietario",
  inquilino: "Inquilino",
  administrador_renta: "Administrador de renta",
  emergencia: "Contacto de emergencia",
};

export const LANGUAGES: Record<ContactLanguage, string> = {
  es: "Español",
  en: "Inglés",
  fr: "Francés",
  it: "Italiano",
  otro: "Otro",
};

const UNKNOWN = "#3f4a56"; // sin dato
const GRAY = "#475569";

// ─── Código → ubicación ─────────────────────────────────────────────

/** "A-305" → { tower: "A", floor: 3, position: 5 }. `null` si el código no sigue el patrón torre + número. */
export function parseUnitCode(code: string) {
  const m = code.trim().match(/^([A-Za-z]+)[-\s]?(\d{3,4})$/);
  if (!m) return null;
  const n = Number(m[2]);
  return { tower: m[1].toUpperCase(), floor: Math.floor(n / 100), position: n % 100 };
}

// ─── Torres ─────────────────────────────────────────────────────────

export interface Tower<U extends Pick<Unit, "tower" | "floor" | "position">> {
  name: string;
  /** Posiciones presentes en la torre (columnas), ordenadas. */
  positions: number[];
  /** Pisos de arriba hacia abajo, con una celda por posición (null si no existe esa unidad). */
  floors: { floor: number; cells: (U | null)[] }[];
}

/** Agrupa por torre → piso → posición. El piso más alto va primero. Las unidades sin ubicación se devuelven aparte. */
export function buildTowers<U extends Pick<Unit, "tower" | "floor" | "position">>(units: U[]) {
  const byTower = new Map<string, U[]>();
  const unplaced: U[] = [];
  for (const u of units) {
    if (!u.tower || u.floor == null || u.position == null) unplaced.push(u);
    else byTower.set(u.tower, [...(byTower.get(u.tower) || []), u]);
  }
  const towers: Tower<U>[] = [...byTower.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "es"))
    .map(([name, list]) => {
      const positions = [...new Set(list.map((u) => u.position!))].sort((a, b) => a - b);
      const floorNums = [...new Set(list.map((u) => u.floor!))].sort((a, b) => b - a);
      return {
        name,
        positions,
        floors: floorNums.map((floor) => ({
          floor,
          cells: positions.map((p) => list.find((u) => u.floor === floor && u.position === p) ?? null),
        })),
      };
    });
  return { towers, unplaced };
}

// ─── Datos incompletos ──────────────────────────────────────────────

export function contactReachable(c: Pick<UnitContact, "phone" | "email">) {
  const p = normalizePhone(c.phone);
  return !!c.email || isWaUsername(p) || p.length >= 10;
}

/** Lista de lo que le falta a la ficha de la unidad (vacía si está completa). */
export function missingData(u: Pick<Unit, "delivery_status" | "delivered_at" | "occupancy">, contacts: Pick<UnitContact, "is_primary" | "phone" | "email">[]) {
  const out: string[] = [];
  if (u.delivery_status === "disponible") return out; // sin vender: no se le exige nada
  const primary = contacts.find((c) => c.is_primary);
  if (!primary) out.push("Sin contacto principal");
  else if (!contactReachable(primary)) out.push("El contacto principal no tiene teléfono ni correo");
  if (u.delivery_status === "entregada" && !u.delivered_at) out.push("Entregada sin fecha de entrega");
  if (u.delivery_status === "entregada" && !u.occupancy) out.push("Sin ocupación");
  return out;
}

// ─── Capas de color ─────────────────────────────────────────────────

export type Layer = "entrega" | "reclamos" | "ocupacion" | "datos";

export const LAYERS: { id: Layer; label: string }[] = [
  { id: "entrega", label: "Entrega" },
  { id: "reclamos", label: "Reclamos abiertos" },
  { id: "ocupacion", label: "Ocupación" },
  { id: "datos", label: "Datos incompletos" },
];

/** Lo mínimo que la cuadrícula necesita de cada unidad (se manda al cliente). */
export interface DirectoryCell {
  id: string;
  code: string;
  tower: string | null;
  floor: number | null;
  position: number | null;
  name: string | null;
  delivery_status: DeliveryStatus;
  occupancy: Occupancy | null;
  open: number;
  overdue: number;
  missing: number;
  search: string;
}

export function cellStyle(c: DirectoryCell, layer: Layer): { color: string; ring?: string } {
  switch (layer) {
    case "entrega":
      return { color: DELIVERY[c.delivery_status].color };
    case "ocupacion":
      return { color: c.occupancy ? OCCUPANCY[c.occupancy].color : UNKNOWN };
    case "datos":
      return { color: c.missing ? "#f59e0b" : "#22c55e" };
    case "reclamos":
      return { color: c.open === 0 ? GRAY : c.open === 1 ? "#f59e0b" : "#ef4444", ring: c.overdue ? "#ef4444" : undefined };
  }
}

export function legend(layer: Layer): { label: string; color: string; ring?: boolean }[] {
  switch (layer) {
    case "entrega":
      return Object.values(DELIVERY);
    case "ocupacion":
      return [...Object.values(OCCUPANCY), { label: "Sin dato", color: UNKNOWN }];
    case "datos":
      return [
        { label: "Completa", color: "#22c55e" },
        { label: "Faltan datos", color: "#f59e0b" },
      ];
    case "reclamos":
      return [
        { label: "Sin reclamos", color: GRAY },
        { label: "1 abierto", color: "#f59e0b" },
        { label: "2 o más", color: "#ef4444" },
        { label: "Alguno vencido", color: "transparent", ring: true },
      ];
  }
}

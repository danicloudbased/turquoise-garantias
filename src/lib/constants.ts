import type { ClaimStatus } from "./types";

export const PROJECT_NAME = process.env.NEXT_PUBLIC_PROJECT_NAME || "Turquoise Las Canas";
export const CLAIM_PREFIX = process.env.NEXT_PUBLIC_CLAIM_PREFIX || "TQ";
export const ADMIN_WHATSAPP = process.env.NEXT_PUBLIC_ADMIN_WHATSAPP || "";

export const STATUS: Record<
  ClaimStatus,
  { label: string; client: string; short: string; color: string; step: number; hint: string }
> = {
  nuevo:             { label: "Por asignar",        client: "Recibido", short: "Recibido",                 color: "#a78bfa", step: 0, hint: "La administración lo está revisando" },
  asignado:          { label: "Con contratista",    client: "Enviado al contratista", short: "Asignado",   color: "#60a5fa", step: 1, hint: "El contratista le contactará para coordinar la visita" },
  visita_programada: { label: "Visita programada",  client: "Visita programada", short: "Visita",        color: "#22d3ee", step: 2, hint: "Ya hay fecha de visita" },
  en_proceso:        { label: "En reparación",      client: "En reparación", short: "Reparación",            color: "#fbbf24", step: 3, hint: "El contratista está trabajando en la solución" },
  resuelto:          { label: "Espera al cliente",  client: "Resuelto · confírmenos", short: "Resuelto",   color: "#34d399", step: 4, hint: "Confirme si el problema quedó resuelto" },
  cerrado:           { label: "Cerrado",            client: "Cerrado", short: "Cerrado",                  color: "#10b981", step: 5, hint: "Reclamo finalizado" },
  no_procede:        { label: "No procede",         client: "No procede", short: "No procede",               color: "#94a3b8", step: -1, hint: "Este reclamo no aplica a la garantía" },
};

export const OPEN_STATUSES: ClaimStatus[] = ["nuevo", "asignado", "visita_programada", "en_proceso", "resuelto"];
export const ACTIVE_WORK: ClaimStatus[] = ["asignado", "visita_programada", "en_proceso"];
export const CLIENT_STEPS: ClaimStatus[] = ["nuevo", "asignado", "visita_programada", "en_proceso", "resuelto", "cerrado"];

export const AREAS = [
  "Sala / comedor",
  "Cocina",
  "Baño principal",
  "Baño secundario",
  "Baño de visitas",
  "Habitación principal",
  "Otra habitación",
  "Balcón / terraza",
  "Área de lavado",
  "Todo el apartamento",
  "Área común / parqueo",
];

export const AVAILABILITY = ["Mañana (8–12)", "Tarde (12–5)", "Cualquier hora", "Solo fines de semana"];

export const MAX_PHOTOS = 6;
export const AUTO_CLOSE_DAYS = 5;

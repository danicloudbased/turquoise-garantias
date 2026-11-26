import { PROJECT_NAME, STATUS } from "./constants";
import { claimCode, fmtDateTime, truncate } from "./format";
import type { ClaimFull } from "./types";

export function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}

export const trackingUrl = (token: string) => `${siteUrl()}/seguimiento/${token}`;
export const portalUrl = (token: string) => `${siteUrl()}/contratista/${token}`;
export const panelClaimUrl = (id: string) => `${siteUrl()}/panel/reclamos/${id}`;
export const formUrl = (unitCode?: string) => `${siteUrl()}/reclamo${unitCode ? `?u=${encodeURIComponent(unitCode)}` : ""}`;

// ─── Mensajes de WhatsApp prellenados ───────────────────────────────

export function msgToContractor(c: ClaimFull) {
  const hola = c.contractor?.contact_name ? `Hola ${c.contractor.contact_name}` : "Saludos";
  return [
    `${hola}, le escribe la administración de ${PROJECT_NAME}.`,
    `Tiene un reclamo de garantía asignado:`,
    ``,
    `*${claimCode(c.number)}* · Apto *${c.unit.code}*${c.priority === "urgente" ? " · ⚠️ URGENTE" : ""}`,
    `${c.discipline.name}${c.area ? ` – ${c.area}` : ""}: ${truncate(c.description, 220)}`,
    ``,
    `Fotos, contacto del cliente y para actualizar el estado:`,
    c.contractor ? portalUrl(c.contractor.access_token) : "",
  ].join("\n");
}

export function msgToClient(c: ClaimFull) {
  const extra =
    c.status === "visita_programada" && c.visit_at
      ? ` Visita: ${fmtDateTime(c.visit_at)}.`
      : c.status === "resuelto"
        ? " Por favor confírmenos si quedó resuelto en el enlace."
        : "";
  return `Hola ${c.reporter_name.split(" ")[0]}, le escribe la administración de ${PROJECT_NAME} sobre su reclamo *${claimCode(
    c.number,
  )}* (apto ${c.unit.code}). Estado: *${STATUS[c.status].client}*.${extra}\n\nSeguimiento: ${trackingUrl(c.public_token)}`;
}

export function msgContractorToClient(c: ClaimFull) {
  return `Hola ${c.reporter_name.split(" ")[0]}, le escribe ${c.contractor?.contact_name || c.contractor?.name || "el contratista"}${
    c.contractor?.contact_name ? ` de ${c.contractor.name}` : ""
  } por su reclamo de garantía ${claimCode(c.number)} en ${PROJECT_NAME} (apto ${c.unit.code}). ¿Cuándo podemos pasar a revisar?`;
}

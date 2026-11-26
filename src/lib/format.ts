import { CLAIM_PREFIX } from "./constants";

const TZ = "America/Santo_Domingo"; // UTC-4 todo el año (sin horario de verano)

export const claimCode = (n: number) => `${CLAIM_PREFIX}-${String(n).padStart(4, "0")}`;

export function fmtDate(d: string | Date | null | undefined) {
  if (!d) return "—";
  const date = typeof d === "string" && d.length === 10 ? new Date(`${d}T12:00:00-04:00`) : new Date(d);
  return new Intl.DateTimeFormat("es-DO", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function fmtDateTime(d: string | Date | null | undefined) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("es-DO", {
    timeZone: TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(d));
}

export function fmtAgo(d: string | Date, now = new Date()) {
  const diff = (new Date(d).getTime() - now.getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
  const abs = Math.abs(diff);
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  return rtf.format(Math.round(diff / 86400), "day");
}

export const daysBetween = (a: string | Date, b: string | Date = new Date()) =>
  Math.max(0, (new Date(b).getTime() - new Date(a).getTime()) / 86_400_000);

/** Usuario de WhatsApp (@usuario): letras, números, punto y guion bajo. */
export const isWaUsername = (raw: string | null | undefined) => /^@[\p{L}\p{N}._]{2,}$/u.test((raw || "").replace(/\s+/g, ""));

/** Normaliza teléfonos dominicanos a formato internacional (1809…). Un @usuario de WhatsApp se guarda tal cual (en minúsculas). */
export function normalizePhone(raw: string | null | undefined) {
  const v = (raw || "").trim();
  if (v.startsWith("@")) return v.replace(/\s+/g, "").toLowerCase();
  const digits = v.replace(/\D/g, "");
  if (digits.length === 10 && /^(809|829|849)/.test(digits)) return `1${digits}`;
  return digits;
}

export function prettyPhone(raw: string | null | undefined) {
  const p = normalizePhone(raw);
  if (p.length === 11 && p.startsWith("1")) return `(${p.slice(1, 4)}) ${p.slice(4, 7)}-${p.slice(7)}`;
  return isWaUsername(p) ? p : raw || "";
}

/**
 * Enlace de WhatsApp con el mensaje escrito. `null` si no hay número o si es un @usuario:
 * el enlace wa.me/<usuario> todavía no abre el chat en todas las regiones, así que se muestra el usuario para buscarlo en la app.
 */
export function waLink(phone: string | null | undefined, text: string) {
  const p = normalizePhone(phone);
  if (!p || isWaUsername(p)) return null;
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}

/** Enlace para llamar. `null` si no hay número o si es un @usuario de WhatsApp. */
export function telLink(phone: string | null | undefined) {
  const p = normalizePhone(phone);
  if (!p || isWaUsername(p)) return null;
  return `tel:+${p}`;
}

/** <input type="datetime-local"> → ISO en hora de RD */
export const localInputToISO = (v: string) => new Date(`${v.length === 16 ? `${v}:00` : v}-04:00`).toISOString();

/** ISO → valor para <input type="datetime-local"> en hora de RD */
export function isoToLocalInput(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() - 4 * 3_600_000);
  return d.toISOString().slice(0, 16);
}

export const truncate = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

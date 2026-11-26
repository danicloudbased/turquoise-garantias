export type WarrantyState = "vigente" | "vencida" | "sin_fecha";

/** Garantía evaluada a la fecha del reclamo: entrega de llaves + meses de la disciplina. */
export function getWarranty(deliveredAt: string | null | undefined, months: number, claimDate: string | Date) {
  if (!deliveredAt) return { state: "sin_fecha" as WarrantyState, until: null as Date | null };
  const [y, m, d] = deliveredAt.slice(0, 10).split("-").map(Number);
  const until = new Date(Date.UTC(y, m - 1 + months, d, 23, 59, 59));
  const at = new Date(claimDate);
  return { state: (at <= until ? "vigente" : "vencida") as WarrantyState, until };
}

export const WARRANTY_LABEL: Record<WarrantyState, string> = {
  vigente: "En garantía",
  vencida: "Garantía vencida",
  sin_fecha: "Sin fecha de entrega",
};

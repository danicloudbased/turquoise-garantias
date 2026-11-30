"use client";

import { Loader2, Upload } from "lucide-react";
import { useActionState } from "react";
import { importUnitsAction } from "@/app/panel/actions";
import { UNIT_COLUMNS } from "@/lib/unit-import";

export function ImportUnits({ open }: { open: boolean }) {
  const [state, action, pending] = useActionState(importUnitsAction, {});
  return (
    <details open={open} className="glass rounded-2xl p-5">
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-white">
        <Upload className="h-4 w-4 text-brand-300" /> Cargar / actualizar desde Excel
      </summary>
      <form action={action} className="mt-4 space-y-3">
        <p className="text-sm text-white/55">
          Copie las columnas desde Excel <b className="text-white/80">con la fila de títulos</b> y péguelas aquí. Se reconocen en cualquier orden:{" "}
          <b className="text-white/80">{UNIT_COLUMNS.map((c) => c.title).join(" · ")}</b>. Solo <b className="text-white/80">Unidad</b> es obligatoria. Fechas en día/mes/año. Si
          una celda está vacía se conserva el dato anterior. El CSV de <i>Exportar</i> trae estas mismas columnas.
        </p>
        <textarea
          name="data"
          rows={7}
          className="field-dark font-mono text-xs"
          placeholder={"Unidad\tPropietario\tTeléfono\tCorreo\tFecha de entrega\tEstado de entrega\tOcupación\tLlave en oficina\nA-101\tJuan Pérez\t8095551234\tjuan@correo.com\t15/01/2026\tEntregada\tPropietario\tSí"}
        />
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn-brand" disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Importar
          </button>
          {state.msg && <span className="text-sm text-emerald-300">{state.msg}</span>}
          {state.error && <span className="text-sm text-red-300">{state.error}</span>}
        </div>
      </form>
    </details>
  );
}

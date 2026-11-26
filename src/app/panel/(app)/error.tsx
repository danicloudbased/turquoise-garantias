"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

export default function PanelError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <AlertTriangle className="mx-auto h-10 w-10 text-amber-300" />
      <h1 className="mt-4 text-xl font-semibold text-white">Algo salió mal</h1>
      <p className="mt-2 text-sm text-white/50">{error.message || "Error inesperado."}</p>
      <button onClick={reset} className="btn-ghost mt-6">
        <RotateCcw className="h-4 w-4" /> Reintentar
      </button>
    </div>
  );
}

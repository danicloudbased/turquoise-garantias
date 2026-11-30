"use client";

import { Search, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { buildTowers, cellStyle, LAYERS, legend, type DirectoryCell, type Layer } from "@/lib/units";

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** Número de la unidad sin la torre: "A-305" → "305". */
const shortCode = (c: DirectoryCell) => (c.floor != null && c.position != null ? `${c.floor}${String(c.position).padStart(2, "0")}` : c.code);

export function Directory({ cells, initialLayer, initialQuery, selected }: { cells: DirectoryCell[]; initialLayer: Layer; initialQuery: string; selected?: string }) {
  const [layer, setLayer] = useState<Layer>(initialLayer);
  const [query, setQuery] = useState(initialQuery);
  const { towers, unplaced } = useMemo(() => buildTowers(cells), [cells]);

  const term = fold(query.trim());
  const matches = useMemo(() => (term ? new Set(cells.filter((c) => fold(c.search).includes(term)).map((c) => c.id)) : null), [cells, term]);

  /** Mantiene la capa y la búsqueda en la URL para que la ficha y el enlace las conserven. */
  const href = (code: string) => {
    const p = new URLSearchParams();
    if (layer !== "entrega") p.set("capa", layer);
    if (query.trim()) p.set("q", query.trim());
    p.set("u", code);
    return `/panel/unidades?${p}`;
  };
  const chooseLayer = (l: Layer) => {
    setLayer(l);
    const url = new URL(window.location.href);
    if (l === "entrega") url.searchParams.delete("capa");
    else url.searchParams.set("capa", l);
    window.history.replaceState(null, "", url);
  };

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of cells) {
      const { color, ring } = cellStyle(c, layer);
      m.set(color, (m.get(color) || 0) + 1);
      if (ring) m.set("ring", (m.get("ring") || 0) + 1);
    }
    return m;
  }, [cells, layer]);

  const cell = (c: DirectoryCell) => {
    const { color, ring } = cellStyle(c, layer);
    const dim = matches && !matches.has(c.id);
    const hit = matches?.has(c.id);
    const isSel = selected === c.code;
    return (
      <Link
        key={c.id}
        href={href(c.code)}
        scroll={false}
        prefetch={false}
        title={`${c.code}${c.name ? ` · ${c.name}` : ""}`}
        aria-label={`Unidad ${c.code}${c.name ? `, ${c.name}` : ""}`}
        className={`tabular relative flex aspect-square items-center justify-center rounded-lg text-[13px] font-semibold text-white transition hover:scale-[1.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 sm:text-sm ${
          dim ? "opacity-20" : ""
        } ${hit || isSel ? "z-10 ring-2 ring-brand-300 ring-offset-2 ring-offset-ink-950" : ""}`}
        style={{
          background: `${color}2e`,
          border: `1px solid ${color}80`,
          boxShadow: ring ? `inset 0 0 0 2px ${ring}` : undefined,
        }}
      >
        {shortCode(c)}
        {layer === "reclamos" && c.open > 0 && (
          <span className="absolute right-1 top-1 text-[9px] font-bold leading-none" style={{ color }}>
            {c.open}
          </span>
        )}
      </Link>
    );
  };

  return (
    <div className="space-y-4">
      {/* Capas + buscador */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-white/[0.04] p-1" role="tablist" aria-label="Capa de color">
          {LAYERS.map((l) => (
            <button
              key={l.id}
              type="button"
              role="tab"
              aria-selected={layer === l.id}
              onClick={() => chooseLayer(l.id)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium transition ${layer === l.id ? "bg-white/10 text-white" : "text-white/55 hover:text-white"}`}
            >
              {l.label}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar unidad o nombre"
            aria-label="Buscar unidad o nombre"
            className="field-dark w-full py-2 pl-9 pr-9 text-sm lg:w-72"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-white/40 hover:text-white" aria-label="Borrar búsqueda">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
      {matches && (
        <p className="text-sm text-white/50">
          {matches.size === 0 ? "Ninguna unidad coincide." : `${matches.size} unidad(es) coinciden.`}
          {matches.size > 0 && matches.size <= 6 && (
            <span className="ml-2 inline-flex flex-wrap gap-1.5">
              {cells
                .filter((c) => matches.has(c.id))
                .map((c) => (
                  <Link key={c.id} href={href(c.code)} scroll={false} prefetch={false} className="rounded-md bg-white/[0.06] px-2 py-0.5 text-xs text-white hover:bg-white/10">
                    {c.code}
                    {c.name ? ` · ${c.name}` : ""}
                  </Link>
                ))}
            </span>
          )}
        </p>
      )}

      {/* Torres */}
      <div className="grid gap-4 md:grid-cols-2">
        {towers.map((t) => (
          <section key={t.name} className="glass rounded-2xl p-4 sm:p-5" aria-label={`Torre ${t.name}`}>
            <h2 className="mb-4 text-center text-xs font-semibold uppercase tracking-[0.35em] text-white/60">Torre {t.name}</h2>
            <div className="space-y-2">
              {t.floors.map((f) => (
                <div key={f.floor} className="flex items-center gap-2">
                  <span className="tabular w-6 shrink-0 text-right text-[10px] font-medium uppercase tracking-wider text-white/30">P{f.floor}</span>
                  <div className="grid flex-1 gap-2" style={{ gridTemplateColumns: `repeat(${t.positions.length}, minmax(0, 1fr))` }}>
                    {f.cells.map((c, i) => (c ? cell(c) : <div key={`v${i}`} className="aspect-square rounded-lg border border-dashed border-white/[0.06]" />))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {unplaced.length > 0 && (
        <section className="glass rounded-2xl p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-white/50">Sin ubicar en una torre</h2>
          <div className="flex flex-wrap gap-2">
            {unplaced.map((c) => (
              <div key={c.id} className="w-20">
                {cell(c)}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Leyenda */}
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 pt-1 text-xs text-white/55" aria-label="Leyenda">
        {legend(layer).map((l) => (
          <span key={l.label} className="inline-flex items-center gap-2">
            <span
              className="h-3.5 w-3.5 rounded"
              style={l.ring ? { boxShadow: "inset 0 0 0 2px #ef4444", background: "rgba(255,255,255,.04)" } : { background: `${l.color}2e`, border: `1px solid ${l.color}80` }}
            />
            {l.label}
            <span className="tabular text-white/30">{(l.ring ? counts.get("ring") : counts.get(l.color)) ?? 0}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

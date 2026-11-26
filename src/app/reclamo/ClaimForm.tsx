"use client";

import { AlertTriangle, ArrowRight, Check, ChevronDown, Loader2 } from "lucide-react";
import { startTransition, useActionState, useEffect, useMemo, useRef } from "react";
import { DisciplineIcon } from "@/components/DisciplineIcon";
import { PhotoInput } from "@/components/PhotoInput";
import { PublicCard, Step } from "@/components/PublicShell";
import { AREAS, AVAILABILITY, MAX_PHOTOS } from "@/lib/constants";
import type { Discipline } from "@/lib/types";
import { createClaim, type FormState } from "./actions";

type UnitOpt = { id: string; code: string };
const STORE = "tq-reclamo-contacto";

export function ClaimForm({
  units,
  disciplines,
  presetUnit,
  source,
}: {
  units: UnitOpt[];
  disciplines: Pick<Discipline, "id" | "name" | "description" | "icon" | "color">[];
  presetUnit?: string;
  source?: string;
}) {
  // onSubmit + startTransition (en vez de action={...}) para que React NO borre el formulario si hay un error.
  const [state, dispatch, pending] = useActionState<FormState, FormData>(createClaim, {});
  const formRef = useRef<HTMLFormElement>(null);
  const errRef = useRef<HTMLDivElement>(null);

  const grouped = useMemo(() => {
    const g = new Map<string, UnitOpt[]>();
    for (const u of units) {
      const tower = u.code.match(/^([A-Za-z]+|\d+)[-\s]/)?.[1]?.toUpperCase() || "Unidades";
      g.set(tower, [...(g.get(tower) || []), u]);
    }
    return [...g.entries()];
  }, [units]);

  const presetId = presetUnit ? units.find((u) => u.code.toLowerCase() === presetUnit.toLowerCase())?.id : undefined;

  // Recordar datos de contacto en este teléfono para el próximo reclamo.
  useEffect(() => {
    if (source === "panel") return;
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || "null");
      const f = formRef.current;
      if (!saved || !f) return;
      (["reporter_name", "reporter_phone", "reporter_email"] as const).forEach((k) => {
        const el = f.elements.namedItem(k) as HTMLInputElement | null;
        if (el && !el.value && saved[k]) el.value = saved[k];
      });
      const sel = f.elements.namedItem("unit_id") as HTMLSelectElement | null;
      if (sel && !sel.value && saved.unit_id && units.some((u) => u.id === saved.unit_id)) sel.value = saved.unit_id;
    } catch {}
  }, [units, source]);

  useEffect(() => {
    if (state.error) errRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [state]);

  function remember() {
    if (source === "panel") return;
    try {
      const f = formRef.current!;
      const get = (k: string) => (f.elements.namedItem(k) as HTMLInputElement | null)?.value || "";
      localStorage.setItem(STORE, JSON.stringify({ reporter_name: get("reporter_name"), reporter_phone: get("reporter_phone"), reporter_email: get("reporter_email"), unit_id: get("unit_id") }));
    } catch {}
  }

  return (
    <form
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault();
        remember();
        const fd = new FormData(e.currentTarget);
        startTransition(() => dispatch(fd));
      }}
      className="space-y-4"
    >
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {source && <input type="hidden" name="source" value={source} />}

      <PublicCard>
        <Step n={1} title="Su apartamento" hint="Para saber dónde es y verificar la garantía." />
        <label className="mb-1.5 block text-sm font-medium text-slate-700">Apartamento</label>
        <div className="relative">
        <select name="unit_id" required defaultValue={presetId || ""} className="field appearance-none pr-10 text-[17px] font-semibold">
          <option value="" disabled>
            Seleccione…
          </option>
          {grouped.length > 1
            ? grouped.map(([tower, list]) => (
                <optgroup key={tower} label={`Torre / bloque ${tower}`}>
                  {list.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.code}
                    </option>
                  ))}
                </optgroup>
              ))
            : units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.code}
                </option>
              ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Nombre de quien reporta</label>
            <input name="reporter_name" required autoComplete="name" className="field" placeholder="Nombre y apellido" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">WhatsApp / teléfono</label>
            <input name="reporter_phone" required type="text" autoComplete="tel" autoCapitalize="none" className="field" placeholder="809 000 0000 o @usuario" />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Correo <span className="font-normal text-slate-400">(opcional)</span>
            </label>
            <input name="reporter_email" type="email" inputMode="email" autoComplete="email" className="field" placeholder="para recibir avisos" />
          </div>
        </div>
      </PublicCard>

      <PublicCard>
        <Step n={2} title="¿Qué está fallando?" hint="Elija la opción más cercana. Cada tipo va a su contratista de garantía." />
        <div className="grid grid-cols-2 gap-2.5">
          {disciplines.map((d) => (
            <label key={d.id} className="relative block cursor-pointer">
              <input type="radio" name="discipline_id" value={d.id} required className="card-input peer sr-only" />
              <div className="card-opt flex h-full flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 transition hover:border-slate-300">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: `${d.color}1f`, color: d.color }}>
                  <DisciplineIcon icon={d.icon} className="h-5 w-5" />
                </span>
                <span className="text-[15px] font-semibold leading-tight text-slate-900">{d.name}</span>
                {d.description && <span className="text-xs leading-snug text-slate-500">{d.description}</span>}
                <span className="card-check absolute right-2.5 top-2.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-white opacity-0 transition">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              </div>
            </label>
          ))}
        </div>
      </PublicCard>

      <PublicCard>
        <Step n={3} title="Cuéntenos el problema" />
        <label className="mb-2 block text-sm font-medium text-slate-700">¿Dónde?</label>
        <div className="flex flex-wrap gap-2">
          {AREAS.map((a) => (
            <label key={a} className="cursor-pointer">
              <input type="radio" name="area" value={a} className="chip-input peer sr-only" />
              <span className="chip inline-block rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-700 transition">{a}</span>
            </label>
          ))}
        </div>

        <label className="mb-1.5 mt-5 block text-sm font-medium text-slate-700">Descripción</label>
        <textarea
          name="description"
          required
          minLength={10}
          rows={4}
          className="field resize-y"
          placeholder="Ej.: El aire de la habitación principal enciende pero no enfría desde el martes. Gotea agua por la pared."
        />

        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-red-200 bg-red-50/60 p-3.5">
          <input type="checkbox" name="urgente" className="mt-0.5 h-5 w-5 shrink-0 accent-red-600" />
          <span>
            <span className="flex items-center gap-1.5 text-sm font-semibold text-red-800">
              <AlertTriangle className="h-4 w-4" /> Es urgente
            </span>
            <span className="mt-0.5 block text-xs leading-snug text-red-700/80">Agua saliendo ahora mismo, chispas u olor a quemado, sin agua o sin luz en todo el apartamento.</span>
          </span>
        </label>

        <label className="mb-2 mt-5 block text-sm font-medium text-slate-700">¿Cuándo pueden pasar a revisar?</label>
        <div className="flex flex-wrap gap-2">
          {AVAILABILITY.map((a) => (
            <label key={a} className="cursor-pointer">
              <input type="radio" name="availability" value={a} className="chip-input peer sr-only" />
              <span className="chip inline-block rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-700 transition">{a}</span>
            </label>
          ))}
        </div>
      </PublicCard>

      <PublicCard>
        <Step n={4} title="Fotos" hint="Con fotos el contratista llega sabiendo qué traer. Hasta 6." />
        <PhotoInput name="fotos" max={MAX_PHOTOS} />
      </PublicCard>

      {state.error && (
        <div ref={errRef} role="alert" className="flex items-start gap-2.5 rounded-2xl bg-red-50 p-4 text-sm font-medium text-red-800 ring-1 ring-red-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {state.error}
        </div>
      )}

      <Submit pending={pending} />
      <p className="px-4 text-center text-xs leading-relaxed text-slate-500">
        Al enviar recibirá un enlace para seguir su reclamo. La administración del condominio lo canaliza con el contratista responsable.
      </p>
    </form>
  );
}

function Submit({ pending }: { pending: boolean }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-6 py-4 text-base font-semibold text-white shadow-lg shadow-brand-700/20 transition hover:bg-brand-700 active:scale-[.99] disabled:opacity-70"
    >
      {pending ? (
        <>
          <Loader2 className="h-5 w-5 animate-spin" /> Enviando…
        </>
      ) : (
        <>
          Enviar reclamo <ArrowRight className="h-5 w-5" />
        </>
      )}
    </button>
  );
}

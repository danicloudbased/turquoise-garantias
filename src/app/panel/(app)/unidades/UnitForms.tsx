"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import type { ContactLanguage, ContactRole, Unit, UnitContact } from "@/lib/types";
import { DELIVERY, LANGUAGES, OCCUPANCY, ROLES } from "@/lib/units";
import { saveContactAction, saveUnitDetailsAction, type UnitMsg } from "./actions";

function Status({ state, pending }: { state: UnitMsg; pending: boolean }) {
  if (pending) return <Loader2 className="h-4 w-4 animate-spin text-white/50" />;
  if (state.error) return <span className="text-sm text-red-300">{state.error}</span>;
  if (state.msg) return <span className="text-sm text-emerald-300">{state.msg}</span>;
  return null;
}

/** Cierra la ficha con Escape y bloquea el scroll de la página mientras está abierta. */
export function DrawerBehavior({ closeHref }: { closeHref: string }) {
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") router.push(closeHref, { scroll: false });
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [router, closeHref]);
  return null;
}

/** Entrega, ocupación, llave y notas. */
export function UnitDetailsForm({ unit }: { unit: Unit }) {
  const [state, action, pending] = useActionState(saveUnitDetailsAction, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="id" value={unit.id} />
      <label>
        <span className="label-dark">Estado de entrega</span>
        <select name="delivery_status" defaultValue={unit.delivery_status} className="field-dark py-2 text-sm">
          {Object.entries(DELIVERY).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="label-dark">Fecha de entrega</span>
        <input name="delivered_at" type="date" defaultValue={unit.delivered_at || ""} className="field-dark py-2 text-sm [color-scheme:dark]" />
      </label>
      <label>
        <span className="label-dark">Ocupación</span>
        <select name="occupancy" defaultValue={unit.occupancy || ""} className="field-dark py-2 text-sm">
          <option value="">Sin dato</option>
          {Object.entries(OCCUPANCY).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2.5 self-end rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white/80">
        <input type="checkbox" name="key_in_office" defaultChecked={unit.key_in_office} className="h-4 w-4 accent-teal-400" />
        Llave en la oficina
      </label>
      <label className="sm:col-span-2">
        <span className="label-dark">Notas de acceso</span>
        <textarea name="access_notes" defaultValue={unit.access_notes || ""} rows={2} placeholder="Horario, quién abre, mascotas, alarma…" className="field-dark py-2 text-sm" />
      </label>
      <label className="sm:col-span-2">
        <span className="label-dark">Notas</span>
        <textarea name="notes" defaultValue={unit.notes || ""} rows={2} className="field-dark py-2 text-sm" />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-brand py-2 text-sm" disabled={pending}>
          Guardar unidad
        </button>
        <Status state={state} pending={pending} />
      </div>
    </form>
  );
}

/** Crear o editar un contacto de la unidad. */
export function ContactForm({ unitId, contact, onlyOne }: { unitId: string; contact?: UnitContact; onlyOne?: boolean }) {
  const [state, action, pending] = useActionState(saveContactAction, {});
  return (
    <form action={action} className="grid gap-2.5 sm:grid-cols-2">
      <input type="hidden" name="unit_id" value={unitId} />
      <input type="hidden" name="id" value={contact?.id || ""} />
      <input name="name" required defaultValue={contact?.name || ""} placeholder="Nombre *" className="field-dark py-2 text-sm sm:col-span-2" />
      <select name="role" defaultValue={contact?.role || "propietario"} className="field-dark py-2 text-sm" aria-label="Rol">
        {(Object.entries(ROLES) as [ContactRole, string][]).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      <select name="language" defaultValue={contact?.language || "es"} className="field-dark py-2 text-sm" aria-label="Idioma">
        {(Object.entries(LANGUAGES) as [ContactLanguage, string][]).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      <input name="phone" defaultValue={contact?.phone || ""} placeholder="Teléfono o @usuario" autoCapitalize="none" className="field-dark py-2 text-sm" />
      <input name="email" type="email" defaultValue={contact?.email || ""} placeholder="Correo" className="field-dark py-2 text-sm" />
      <input name="notes" defaultValue={contact?.notes || ""} placeholder="Notas (horario, cómo prefiere que lo contacten…)" className="field-dark py-2 text-sm sm:col-span-2" />
      <label className="flex items-center gap-2 text-sm text-white/70 sm:col-span-2">
        <input type="checkbox" name="is_primary" defaultChecked={contact ? contact.is_primary : onlyOne} className="h-4 w-4 accent-teal-400" />
        Contacto principal (recibe los avisos de la unidad)
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-brand py-2 text-sm" disabled={pending}>
          {contact ? "Guardar contacto" : "Agregar contacto"}
        </button>
        <Status state={state} pending={pending} />
      </div>
    </form>
  );
}

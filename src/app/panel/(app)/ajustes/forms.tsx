"use client";

import { Loader2, Mail, UserPlus } from "lucide-react";
import { useActionState } from "react";
import { addStaffAction, testEmailAction } from "@/app/panel/actions";

export function AddStaffForm() {
  const [state, action, pending] = useActionState(addStaffAction, {});
  return (
    <form action={action} className="grid gap-2.5 sm:grid-cols-[1fr_1fr_1fr_auto]">
      <input name="name" placeholder="Nombre" className="field-dark py-2 text-sm" />
      <input name="email" type="email" required placeholder="Correo" className="field-dark py-2 text-sm" />
      <input name="password" type="text" minLength={8} placeholder="Contraseña inicial (mín. 8)" className="field-dark py-2 text-sm" autoComplete="off" />
      <button className="btn-brand py-2" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} Dar acceso
      </button>
      {(state.msg || state.error) && <p className={`text-sm sm:col-span-4 ${state.error ? "text-red-300" : "text-emerald-300"}`}>{state.msg || state.error}</p>}
    </form>
  );
}

export function TestEmailButton() {
  const [state, action, pending] = useActionState(testEmailAction, {});
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <button className="btn-ghost py-2" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />} Enviarme un correo de prueba
      </button>
      {(state.msg || state.error) && <span className={`text-sm ${state.error ? "text-red-300" : "text-emerald-300"}`}>{state.msg || state.error}</span>}
    </form>
  );
}

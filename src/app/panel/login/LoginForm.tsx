"use client";

import { Loader2, LogIn } from "lucide-react";
import { useActionState } from "react";
import { signIn } from "./actions";

export function LoginForm({ initialError }: { initialError?: string }) {
  const [state, action, pending] = useActionState(signIn, { error: initialError });
  return (
    <form action={action} className="space-y-4">
      <div>
        <label className="label-dark">Correo</label>
        <input name="email" type="email" required autoComplete="email" className="field-dark" />
      </div>
      <div>
        <label className="label-dark">Contraseña</label>
        <input name="password" type="password" required autoComplete="current-password" className="field-dark" />
      </div>
      {state.error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-200 ring-1 ring-red-400/20">{state.error}</p>}
      <button className="btn-brand w-full py-3" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />} Entrar
      </button>
    </form>
  );
}

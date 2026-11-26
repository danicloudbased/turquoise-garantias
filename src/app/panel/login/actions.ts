"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/supabase/admin";
import { authClient } from "@/lib/supabase/server";

export async function signIn(_prev: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  if (!email || !password) return { error: "Escriba su correo y contraseña." };

  const supabase = await authClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Correo o contraseña incorrectos." };

  const { data: staff } = await db().from("staff").select("active").eq("email", email).maybeSingle();
  if (!staff?.active) {
    await supabase.auth.signOut();
    return { error: "Este usuario no tiene acceso al panel. Pida a la administración que lo agregue." };
  }
  redirect("/panel");
}

export async function signOut() {
  const supabase = await authClient();
  await supabase.auth.signOut();
  redirect("/panel/login");
}

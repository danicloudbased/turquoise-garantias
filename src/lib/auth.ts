import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./supabase/admin";
import { authClient } from "./supabase/server";

export interface StaffUser {
  email: string;
  name: string;
}

/** Verifica sesión + que el correo esté en la tabla `staff`. Úsalo en cada página y acción del panel. */
export const requireStaff = cache(async (): Promise<StaffUser> => {
  const supabase = await authClient();
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email?.toLowerCase();
  if (!email) redirect("/panel/login");

  const { data: staff } = await db().from("staff").select("email,name,active").eq("email", email).maybeSingle();
  if (!staff || !staff.active) redirect("/panel/login?error=sin-acceso");

  return { email, name: staff.name || email.split("@")[0] };
});

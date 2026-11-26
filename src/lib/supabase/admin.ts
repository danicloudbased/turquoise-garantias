import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./env";

let cached: SupabaseClient | null = null;

/**
 * Cliente con la clave secreta: solo en el servidor.
 * Toda lectura/escritura de datos pasa por aquí después de validar
 * la sesión del personal o el token del enlace (cliente / contratista).
 */
export function db(): SupabaseClient {
  if (cached) return cached;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!SUPABASE_URL || !key) {
    throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL y/o SUPABASE_SECRET_KEY en las variables de entorno.");
  }
  cached = createClient(SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}

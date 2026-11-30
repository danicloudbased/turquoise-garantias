import "server-only";
import { db } from "./supabase/admin";

/**
 * El contacto principal (unit_contacts.is_primary) es la fuente de verdad.
 * Se copia a units.owner_* porque el formulario y los correos leen esos campos.
 */
export async function syncOwnerFromPrimary(unitId: string) {
  let { data: primary } = await db().from("unit_contacts").select("id,name,phone,email").eq("unit_id", unitId).eq("is_primary", true).maybeSingle();
  if (!primary) {
    // Si se quitó el principal, se promueve al propietario o copropietario más antiguo.
    const { data: next } = await db()
      .from("unit_contacts")
      .select("id,name,phone,email")
      .eq("unit_id", unitId)
      .in("role", ["propietario", "copropietario"])
      .order("created_at")
      .limit(1)
      .maybeSingle();
    if (next) {
      await db().from("unit_contacts").update({ is_primary: true }).eq("id", next.id);
      primary = next;
    }
  }
  await db()
    .from("units")
    .update({ owner_name: primary?.name ?? null, owner_phone: primary?.phone ?? null, owner_email: primary?.email ?? null })
    .eq("id", unitId);
}

/** Lo inverso: cuando se editan owner_* (lista o importación), se actualiza o crea el contacto principal. */
export async function upsertPrimaryFromOwner(unitId: string, owner: { name: string | null; phone: string | null; email: string | null }) {
  const { data: primary } = await db().from("unit_contacts").select("id").eq("unit_id", unitId).eq("is_primary", true).maybeSingle();
  if (primary) {
    await db().from("unit_contacts").update({ name: owner.name || "Propietario", phone: owner.phone, email: owner.email }).eq("id", primary.id);
  } else if (owner.name || owner.phone || owner.email) {
    await db()
      .from("unit_contacts")
      .insert({ unit_id: unitId, role: "propietario", name: owner.name || "Propietario", phone: owner.phone, email: owner.email, is_primary: true });
  }
}

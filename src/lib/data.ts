import "server-only";
import { OPEN_STATUSES } from "./constants";
import { BUCKET } from "./supabase/env";
import { db } from "./supabase/admin";
import {
  CLAIM_SELECT,
  type Actor,
  type ClaimEvent,
  type ClaimFile,
  type ClaimFull,
  type ClaimStatus,
  type Contractor,
  type Discipline,
  type Unit,
  type UnitContact,
} from "./types";

export const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export async function getClaim(id: string): Promise<ClaimFull | null> {
  if (!isUuid(id)) return null;
  const { data } = await db().from("claims").select(CLAIM_SELECT).eq("id", id).maybeSingle();
  return (data as ClaimFull) ?? null;
}

export async function getClaimByToken(token: string): Promise<ClaimFull | null> {
  if (!isUuid(token)) return null;
  const { data } = await db().from("claims").select(CLAIM_SELECT).eq("public_token", token).maybeSingle();
  return (data as ClaimFull) ?? null;
}

/** Abiertos + cerrados en los últimos `closedDays` días. */
export async function listClaims(opts: { contractorId?: string; closedDays?: number; statuses?: ClaimStatus[] } = {}) {
  const since = new Date(Date.now() - (opts.closedDays ?? 30) * 86_400_000).toISOString();
  let q = db()
    .from("claims")
    .select(`${CLAIM_SELECT}, photos:claim_files(id)`)
    .order("created_at", { ascending: false })
    .limit(2000);
  if (opts.statuses) q = q.in("status", opts.statuses);
  else q = q.or(`status.in.(${OPEN_STATUSES.join(",")}),closed_at.gte."${since}"`);
  if (opts.contractorId) q = q.eq("contractor_id", opts.contractorId);
  return must(await q) as unknown as ClaimFull[];
}

export async function getEvents(claimId: string, onlyPublic = false): Promise<ClaimEvent[]> {
  let q = db().from("claim_events").select("*").eq("claim_id", claimId).order("created_at", { ascending: true });
  if (onlyPublic) q = q.eq("public", true);
  return must(await q) as ClaimEvent[];
}

export async function getFiles(claimIds: string[]): Promise<Record<string, ClaimFile[]>> {
  if (!claimIds.length) return {};
  const files = must(await db().from("claim_files").select("*").in("claim_id", claimIds).order("created_at")) as ClaimFile[];
  if (files.length) {
    const { data } = await db().storage.from(BUCKET).createSignedUrls(files.map((f) => f.path), 60 * 60 * 4);
    const byPath = new Map((data || []).map((d) => [d.path, d.signedUrl]));
    files.forEach((f) => (f.url = byPath.get(f.path) || undefined));
  }
  return files.reduce<Record<string, ClaimFile[]>>((acc, f) => {
    (acc[f.claim_id] ||= []).push(f);
    return acc;
  }, {});
}

export async function uploadFiles(claimId: string, files: File[], kind: "reporte" | "evidencia", by: Actor) {
  const saved: string[] = [];
  for (const [i, file] of files.entries()) {
    if (!file || file.size === 0) continue;
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${claimId}/${kind}-${Date.now()}-${i}.${ext}`;
    const { error } = await db().storage.from(BUCKET).upload(path, file, { contentType: file.type || "image/jpeg", upsert: false });
    if (error) {
      console.error("[upload]", error.message);
      continue;
    }
    saved.push(path);
  }
  if (saved.length) {
    await db().from("claim_files").insert(saved.map((path) => ({ claim_id: claimId, path, kind, uploaded_by: by })));
  }
  return saved.length;
}

export async function listDisciplines(onlyActive = false): Promise<Discipline[]> {
  let q = db().from("disciplines").select("*").order("sort");
  if (onlyActive) q = q.eq("active", true);
  return must(await q) as Discipline[];
}

export async function listContractors(): Promise<Contractor[]> {
  return must(await db().from("contractors").select("*").order("name")) as Contractor[];
}

export async function getContractorByToken(token: string): Promise<Contractor | null> {
  if (!isUuid(token)) return null;
  const { data } = await db().from("contractors").select("*").eq("access_token", token).eq("active", true).maybeSingle();
  return (data as Contractor) ?? null;
}

export async function listUnits(): Promise<Unit[]> {
  return must(await db().from("units").select("*").order("code").limit(5000)) as Unit[];
}

export async function getUnitByCode(code: string): Promise<Unit | null> {
  const { data } = await db().from("units").select("*").eq("code", code.trim().toUpperCase()).maybeSingle();
  return (data as Unit) ?? null;
}

/** Contactos de todas las unidades (o de una), el principal primero. */
export async function listUnitContacts(unitId?: string): Promise<UnitContact[]> {
  let q = db().from("unit_contacts").select("*").order("is_primary", { ascending: false }).order("created_at").limit(10000);
  if (unitId) q = q.eq("unit_id", unitId);
  return must(await q) as UnitContact[];
}

/** Todos los reclamos de una unidad (abiertos y cerrados), del más reciente al más antiguo. */
export async function listUnitClaims(unitId: string): Promise<ClaimFull[]> {
  return must(await db().from("claims").select(CLAIM_SELECT).eq("unit_id", unitId).order("created_at", { ascending: false }).limit(500)) as unknown as ClaimFull[];
}

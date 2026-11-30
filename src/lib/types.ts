export type ClaimStatus =
  | "nuevo"
  | "asignado"
  | "visita_programada"
  | "en_proceso"
  | "resuelto"
  | "cerrado"
  | "no_procede";

export type Priority = "normal" | "urgente";
export type Actor = "cliente" | "admin" | "contratista" | "sistema";

export interface Contractor {
  id: string;
  name: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  access_token: string;
  active: boolean;
  notes: string | null;
  created_at: string;
}

export interface Discipline {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  color: string;
  warranty_months: number;
  contractor_id: string | null;
  auto_dispatch: boolean;
  sort: number;
  active: boolean;
}

export type DeliveryStatus = "entregada" | "por_entregar" | "disponible";
export type Occupancy = "propietario" | "alquiler_largo" | "alquiler_corto" | "vacio";
export type ContactRole = "propietario" | "copropietario" | "inquilino" | "administrador_renta" | "emergencia";
export type ContactLanguage = "es" | "en" | "fr" | "it" | "otro";

export interface Unit {
  id: string;
  code: string;
  /** Campos del contacto principal (copiados desde unit_contacts; los usan el formulario y los correos). */
  owner_name: string | null;
  owner_phone: string | null;
  owner_email: string | null;
  delivered_at: string | null;
  notes: string | null;
  created_at: string;
  tower: string | null;
  floor: number | null;
  position: number | null;
  delivery_status: DeliveryStatus;
  occupancy: Occupancy | null;
  key_in_office: boolean;
  access_notes: string | null;
}

export interface UnitContact {
  id: string;
  unit_id: string;
  role: ContactRole;
  name: string;
  phone: string | null;
  email: string | null;
  language: ContactLanguage;
  is_primary: boolean;
  notes: string | null;
  created_at: string;
}

export interface Claim {
  id: string;
  number: number;
  public_token: string;
  unit_id: string;
  discipline_id: string;
  contractor_id: string | null;
  status: ClaimStatus;
  priority: Priority;
  area: string | null;
  description: string;
  reporter_name: string;
  reporter_phone: string;
  reporter_email: string | null;
  availability: string | null;
  visit_at: string | null;
  status_changed_at: string;
  assigned_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  reopen_count: number;
  last_reminder_at: string | null;
  resolution_note: string | null;
  rejection_reason: string | null;
  client_rating: number | null;
  source: string;
  created_at: string;
  updated_at: string;
}

/** Reclamo con sus relaciones (lo que usan casi todas las vistas). */
export interface ClaimFull extends Claim {
  unit: Pick<Unit, "id" | "code" | "owner_name" | "owner_phone" | "owner_email" | "delivered_at">;
  discipline: Pick<Discipline, "id" | "name" | "icon" | "color" | "warranty_months">;
  contractor: Pick<Contractor, "id" | "name" | "contact_name" | "phone" | "email" | "access_token"> | null;
  /** Solo en listados: ids de las fotos (para el contador). */
  photos?: { id: string }[];
}

export interface ClaimFile {
  id: string;
  claim_id: string;
  path: string;
  kind: "reporte" | "evidencia";
  uploaded_by: Actor;
  created_at: string;
  url?: string;
}

export interface ClaimEvent {
  id: number;
  claim_id: string;
  actor: Actor;
  actor_name: string | null;
  type: string;
  message: string | null;
  public: boolean;
  created_at: string;
}

export const CLAIM_SELECT =
  "*, unit:units(id,code,owner_name,owner_phone,owner_email,delivered_at), discipline:disciplines(id,name,icon,color,warranty_months), contractor:contractors(id,name,contact_name,phone,email,access_token)";

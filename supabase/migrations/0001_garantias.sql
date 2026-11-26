-- ════════════════════════════════════════════════════════════════════
--  Turquoise · Sistema de reclamos de garantía (post-venta)
--  Pegar completo en Supabase → SQL Editor → Run
-- ════════════════════════════════════════════════════════════════════

-- ─── Tipos ──────────────────────────────────────────────────────────
do $$ begin
  create type claim_status as enum (
    'nuevo',              -- recibido, falta asignar contratista
    'asignado',           -- enviado al contratista, falta programar visita
    'visita_programada',  -- contratista puso fecha de visita
    'en_proceso',         -- reparación en curso
    'resuelto',           -- contratista dice que terminó; espera confirmación del cliente
    'cerrado',            -- cliente confirmó (o cierre automático)
    'no_procede'          -- fuera de garantía / mal uso / duplicado
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type claim_priority as enum ('normal', 'urgente');
exception when duplicate_object then null; end $$;

do $$ begin
  create type actor_type as enum ('cliente', 'admin', 'contratista', 'sistema');
exception when duplicate_object then null; end $$;

-- ─── Contratistas ───────────────────────────────────────────────────
create table if not exists contractors (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,                 -- empresa
  contact_name  text,
  phone         text,
  email         text,
  access_token  uuid not null unique default gen_random_uuid(),  -- enlace del portal
  active        boolean not null default true,
  notes         text,
  created_at    timestamptz not null default now()
);

-- ─── Disciplinas (cada una = una garantía / un contratista) ─────────
create table if not exists disciplines (
  id               text primary key,           -- slug
  name             text not null,
  description      text,                       -- ayuda para el cliente
  icon             text not null default 'circle-help',
  color            text not null default '#64748b',
  warranty_months  int  not null default 12 check (warranty_months >= 0),
  contractor_id    uuid references contractors(id) on delete set null,
  auto_dispatch    boolean not null default false, -- enviar directo al contratista sin revisión
  sort             int  not null default 0,
  active           boolean not null default true
);

-- ─── Unidades ───────────────────────────────────────────────────────
create table if not exists units (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,          -- p.ej. "A-301"
  owner_name    text,
  owner_phone   text,
  owner_email   text,
  delivered_at  date,                          -- entrega de llaves = inicio de garantía
  notes         text,
  created_at    timestamptz not null default now()
);

-- ─── Reclamos ───────────────────────────────────────────────────────
create table if not exists claims (
  id                 uuid primary key default gen_random_uuid(),
  number             int generated always as identity unique,   -- se muestra como TQ-0001
  public_token       uuid not null unique default gen_random_uuid(),
  unit_id            uuid not null references units(id),
  discipline_id      text not null references disciplines(id),
  contractor_id      uuid references contractors(id) on delete set null,
  status             claim_status   not null default 'nuevo',
  priority           claim_priority not null default 'normal',
  area               text,
  description        text not null,
  reporter_name      text not null,
  reporter_phone     text not null,
  reporter_email     text,
  availability       text,
  visit_at           timestamptz,
  status_changed_at  timestamptz not null default now(),
  assigned_at        timestamptz,
  resolved_at        timestamptz,
  closed_at          timestamptz,
  reopen_count       int not null default 0,
  last_reminder_at   timestamptz,
  resolution_note    text,
  rejection_reason   text,
  client_rating      smallint check (client_rating between 1 and 5),
  source             text not null default 'formulario',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists claims_status_idx      on claims (status);
create index if not exists claims_contractor_idx  on claims (contractor_id);
create index if not exists claims_unit_idx        on claims (unit_id);
create index if not exists claims_created_idx     on claims (created_at desc);

-- ─── Fotos ──────────────────────────────────────────────────────────
create table if not exists claim_files (
  id           uuid primary key default gen_random_uuid(),
  claim_id     uuid not null references claims(id) on delete cascade,
  path         text not null,
  kind         text not null default 'reporte' check (kind in ('reporte', 'evidencia')),
  uploaded_by  actor_type not null,
  created_at   timestamptz not null default now()
);
create index if not exists claim_files_claim_idx on claim_files (claim_id);

-- ─── Historial ──────────────────────────────────────────────────────
create table if not exists claim_events (
  id          bigint generated always as identity primary key,
  claim_id    uuid not null references claims(id) on delete cascade,
  actor       actor_type not null,
  actor_name  text,
  type        text not null,  -- creado | asignado | estado | nota | notificacion | recordatorio | reabierto | confirmado
  message     text,
  public      boolean not null default true,  -- visible para el cliente
  created_at  timestamptz not null default now()
);
create index if not exists claim_events_claim_idx on claim_events (claim_id, created_at);

-- ─── Personal con acceso al panel ───────────────────────────────────
create table if not exists staff (
  email       text primary key,
  name        text,
  role        text not null default 'admin',
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

create or replace function staff_lower_email() returns trigger
language plpgsql as $$ begin new.email := lower(trim(new.email)); return new; end $$;
drop trigger if exists staff_lower_email_trg on staff;
create trigger staff_lower_email_trg before insert or update on staff
for each row execute function staff_lower_email();

-- ─── Triggers: updated_at y status_changed_at automáticos ───────────
create or replace function claims_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    new.status_changed_at := now();
    if new.status = 'asignado' and new.assigned_at is null then new.assigned_at := now(); end if;
    if new.status = 'resuelto' then new.resolved_at := now(); end if;
    if new.status in ('cerrado', 'no_procede') then new.closed_at := now(); end if;
    if new.status not in ('cerrado', 'no_procede') then new.closed_at := null; end if;
  end if;
  if tg_op = 'INSERT' and new.status = 'asignado' then
    new.assigned_at := coalesce(new.assigned_at, now());
  end if;
  return new;
end $$;

drop trigger if exists claims_touch_trg on claims;
create trigger claims_touch_trg before insert or update on claims
for each row execute function claims_touch();

-- ─── Seguridad ──────────────────────────────────────────────────────
-- Todo el acceso pasa por el servidor (Next.js) con la clave secreta,
-- después de validar sesión de staff o el token del enlace.
-- RLS activado SIN políticas = nadie puede leer/escribir desde el navegador.
alter table contractors  enable row level security;
alter table disciplines  enable row level security;
alter table units        enable row level security;
alter table claims       enable row level security;
alter table claim_files  enable row level security;
alter table claim_events enable row level security;
alter table staff        enable row level security;

-- ─── Almacenamiento de fotos (privado) ──────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reclamos', 'reclamos', false, 8388608,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
on conflict (id) do nothing;

-- ─── Disciplinas iniciales (ajusta meses de garantía en el panel) ───
insert into disciplines (id, name, description, icon, color, warranty_months, sort) values
  ('filtraciones',      'Filtraciones y humedad',   'Agua que entra por techo, paredes o ventanas; manchas de humedad', 'droplets',      '#3b82f6', 12, 1),
  ('aire',              'Aire acondicionado',       'No enfría, gotea, hace ruido o no enciende',                       'snowflake',     '#06b6d4', 12, 2),
  ('hidrosanitario',    'Plomería y malos olores',  'Olores en baños o cocina, desagües lentos, fugas, presión de agua', 'shower-head',   '#8b5cf6', 12, 3),
  ('electrico',         'Eléctrico',                'Tomacorrientes, breakers, luces, interruptores',                    'zap',           '#f59e0b', 12, 4),
  ('electrodomesticos', 'Electrodomésticos',        'Estufa, nevera, lavadora, campana, calentador',                     'refrigerator',  '#ec4899', 12, 5),
  ('puertas_ventanas',  'Puertas, ventanas y cerraduras', 'No cierran bien, vidrios, rieles, cerraduras',                'door-open',     '#14b8a6', 12, 6),
  ('terminaciones',     'Terminaciones',            'Pintura, pisos, cerámica, grietas, gabinetes, topes',               'paintbrush',    '#84cc16', 12, 7),
  ('otro',              'Otro',                     'Cualquier otro problema',                                           'circle-help',   '#64748b', 12, 8)
on conflict (id) do nothing;

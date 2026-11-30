-- ════════════════════════════════════════════════════════════════════
--  Turquoise · Directorio de unidades
--  Pegar completo en Supabase → SQL Editor → Run (después de 0001).
--  Se puede correr más de una vez sin duplicar nada.
--  Sin datos financieros: saldos, hipotecas y pagos NO van aquí.
-- ════════════════════════════════════════════════════════════════════

-- ─── Unidades: ubicación, entrega, ocupación y acceso ───────────────
alter table units add column if not exists tower           text;
alter table units add column if not exists floor           int;
alter table units add column if not exists position        int;
alter table units add column if not exists delivery_status text not null default 'por_entregar';
alter table units add column if not exists occupancy       text;
alter table units add column if not exists key_in_office   boolean not null default false;
alter table units add column if not exists access_notes    text;

do $$ begin
  alter table units add constraint units_delivery_status_chk
    check (delivery_status in ('entregada', 'por_entregar', 'disponible'));
exception when duplicate_object then null; end $$;

do $$ begin
  alter table units add constraint units_occupancy_chk
    check (occupancy is null or occupancy in ('propietario', 'alquiler_largo', 'alquiler_corto', 'vacio'));
exception when duplicate_object then null; end $$;

-- Torre, piso y posición a partir del código: "A-305" → A, 3, 5.
-- Los códigos con otro formato (p. ej. "PRUEBA-1") quedan sin ubicar.
update units set
  tower    = upper(m[1]),
  floor    = (m[2])::int / 100,
  position = (m[2])::int % 100
from (select id, regexp_match(code, '^([A-Za-z]+)[- ]?(\d{3,4})$') as m from units) parsed
where units.id = parsed.id and parsed.m is not null and units.tower is null;

-- Las unidades que ya tienen fecha de entrega se marcan como entregadas.
update units set delivery_status = 'entregada'
where delivered_at is not null and delivery_status = 'por_entregar';

create index if not exists units_location_idx on units (tower, floor, position);

-- ─── Contactos por unidad ───────────────────────────────────────────
create table if not exists unit_contacts (
  id          uuid primary key default gen_random_uuid(),
  unit_id     uuid not null references units (id) on delete cascade,
  role        text not null default 'propietario'
              check (role in ('propietario', 'copropietario', 'inquilino', 'administrador_renta', 'emergencia')),
  name        text not null,
  phone       text,
  email       text,
  language    text not null default 'es' check (language in ('es', 'en', 'fr', 'it', 'otro')),
  is_primary  boolean not null default false,
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists unit_contacts_unit_idx on unit_contacts (unit_id);
-- Un solo contacto principal por unidad.
create unique index if not exists unit_contacts_one_primary on unit_contacts (unit_id) where is_primary;

create or replace function unit_contacts_touch() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists unit_contacts_touch_trg on unit_contacts;
create trigger unit_contacts_touch_trg before update on unit_contacts
for each row execute function unit_contacts_touch();

-- El propietario que ya estaba en la unidad pasa a ser su contacto principal.
insert into unit_contacts (unit_id, role, name, phone, email, is_primary)
select u.id, 'propietario', u.owner_name, u.owner_phone, u.owner_email, true
from units u
where u.owner_name is not null
  and not exists (select 1 from unit_contacts c where c.unit_id = u.id);

-- ─── Seguridad ──────────────────────────────────────────────────────
-- Igual que las demás tablas: RLS activado SIN políticas.
alter table unit_contacts enable row level security;

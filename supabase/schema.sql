-- SpoolCircle — Schema Postgres + Realtime + RLS publico para demo + Seed inicial
-- Evento: Supabase Builder Day Rosario (10 Dic 2026)

create extension if not exists "pgcrypto";

-- Limpiar tablas si se re-ejecuta el script en entorno de demo
drop table if exists public.orders cascade;
drop table if exists public.spools cascade;
drop table if exists public.settlements cascade;

-- 1. Inventario de bobinas en tiempo real
create table public.spools (
  id uuid primary key default gen_random_uuid(),
  owner_name text not null,
  owner_niche text not null,
  brand text not null,
  material text not null check (material in ('PLA', 'PETG', 'TPU', 'ABS')),
  color_name text not null,
  color_hex text not null,
  initial_grams int not null default 1000 check (initial_grams > 0),
  remaining_grams int not null check (remaining_grams >= 0),
  status text not null default 'available' check (status in ('available', 'printing', 'lent')),
  updated_at timestamptz not null default now()
);

-- 2. Ordenes delegadas de impresion y prestamos de filamento
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'print_order' check (type in ('print_order', 'filament_loan')),
  title text not null,
  material text not null check (material in ('PLA', 'PETG', 'TPU', 'ABS')),
  color_name text not null,
  requester_name text not null,
  fulfiller_name text not null,
  spool_id uuid null references public.spools(id) on delete set null,
  grams int not null check (grams > 0),
  due_days int not null default 3 check (due_days > 0),
  logistics_note text not null default '',
  status text not null default 'open' check (status in ('open', 'printing', 'completed', 'netted')),
  created_at timestamptz not null default now()
);

-- 3. Registro de compensaciones (clearing) del circulo
create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  cycle_description text not null,
  grams_cancelled int not null check (grams_cancelled > 0),
  participants_count int not null check (participants_count >= 2),
  created_at timestamptz not null default now()
);

-- Indices para consultas y joins frecuentes
create index idx_spools_owner_name on public.spools(owner_name);
create index idx_spools_material on public.spools(material);
create index idx_orders_status on public.orders(status);
create index idx_orders_requester_fulfiller on public.orders(requester_name, fulfiller_name);

-- Trigger para mantener updated_at en spools
create or replace function public.set_spools_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_spools_updated_at
before update on public.spools
for each row
execute function public.set_spools_updated_at();

-- RLS publico para demo de hackaton (sin login obligatorio)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.spools, public.orders, public.settlements to anon, authenticated;

alter table public.spools enable row level security;
alter table public.orders enable row level security;
alter table public.settlements enable row level security;

create policy "Demo public read/write spools"
  on public.spools
  for all
  to anon, authenticated
  using (true)
  with check (true);

create policy "Demo public read/write orders"
  on public.orders
  for all
  to anon, authenticated
  using (true)
  with check (true);

create policy "Demo public read/write settlements"
  on public.settlements
  for all
  to anon, authenticated
  using (true)
  with check (true);

-- Publicacion Supabase Realtime
alter publication supabase_realtime add table public.spools, public.orders, public.settlements;

-- ============================================================================
-- SEED INICIAL: 4 emprendimientos/nichos, 12 bobinas reales, 3 ordenes en ciclo
-- ============================================================================

insert into public.spools (
  id, owner_name, owner_niche, brand, material, color_name, color_hex, initial_grams, remaining_grams, status
) values
  -- 1. Sofi / Estudio Forma — Deco e interiores (Bambu Lab A1 + AMS)
  ('11111111-1111-4111-8111-111111111101', 'Sofi (Estudio Forma)', 'Deco e Interiores · Bambu A1 + AMS', 'Bambu Lab', 'PLA', 'Terracota Mate', '#C96A4B', 1000, 820, 'available'),
  ('11111111-1111-4111-8111-111111111102', 'Sofi (Estudio Forma)', 'Deco e Interiores · Bambu A1 + AMS', 'Bambu Lab', 'PLA', 'Arena Crema', '#E6D8C3', 1000, 640, 'printing'),
  ('11111111-1111-4111-8111-111111111103', 'Sofi (Estudio Forma)', 'Deco e Interiores · Bambu A1 + AMS', 'Printalot', 'PLA', 'Verde Salvia', '#8A9A86', 1000, 175, 'available'),

  -- 2. Lucas / ForgeMini — Miniaturas alta precision (Bambu Lab A1 Mini 0.2mm)
  ('22222222-2222-4222-8222-222222222201', 'Lucas (ForgeMini)', 'Miniaturas 0.2mm · Bambu A1 Mini', 'eSUN', 'PLA', 'Gris Primer', '#7A8088', 1000, 760, 'available'),
  ('22222222-2222-4222-8222-222222222202', 'Lucas (ForgeMini)', 'Miniaturas 0.2mm · Bambu A1 Mini', 'Bambu Lab', 'PLA', 'Negro Mate', '#1F2328', 1000, 510, 'printing'),
  ('22222222-2222-4222-8222-222222222203', 'Lucas (ForgeMini)', 'Miniaturas 0.2mm · Bambu A1 Mini', 'Grilon3', 'PLA', 'Bronce Metalico', '#9E7B4F', 1000, 140, 'available'),

  -- 3. Ema / TechPrint — Piezas tecnicas funcionales (Bambu Lab X1C + AMS)
  ('33333333-3333-4333-8333-333333333301', 'Ema (TechPrint)', 'Piezas Tecnicas · Bambu X1C + AMS', 'Bambu Lab', 'PETG', 'Negro Carbono', '#262A30', 1000, 890, 'available'),
  ('33333333-3333-4333-8333-333333333302', 'Ema (TechPrint)', 'Piezas Tecnicas · Bambu X1C + AMS', 'Grilon3', 'ABS', 'Naranja Industrial', '#E05A2B', 1000, 680, 'available'),
  ('33333333-3333-4333-8333-333333333303', 'Ema (TechPrint)', 'Piezas Tecnicas · Bambu X1C + AMS', 'Bambu Lab', 'PETG', 'Azul Cobalto', '#2458A6', 1000, 320, 'lent'),

  -- 4. Valen / ProtoLab — Accesorios y flexibles (Bambu Lab P1S + AMS)
  ('44444444-4444-4444-8444-444444444401', 'Valen (ProtoLab)', 'Accesorios y Flexibles · Bambu P1S + AMS', 'Bambu Lab', 'TPU', 'Grafito 95A', '#3B3F46', 1000, 740, 'available'),
  ('44444444-4444-4444-8444-444444444402', 'Valen (ProtoLab)', 'Accesorios y Flexibles · Bambu P1S + AMS', 'Printalot', 'PETG', 'Blanco Translucent', '#EAEFF5', 1000, 590, 'available'),
  ('44444444-4444-4444-8444-444444444403', 'Valen (ProtoLab)', 'Accesorios y Flexibles · Bambu P1S + AMS', 'eSUN', 'ABS', 'Rojo Senal', '#C9342D', 1000, 410, 'available');

-- 3 ordenes delegadas que forman un ciclo compensable:
-- Sofi -> Lucas (220g), Lucas -> Ema (180g), Ema -> Sofi (240g)
-- Ciclo detectable: Sofi -> Lucas -> Ema -> Sofi por 180g por tramo (540g compensados en total)
insert into public.orders (
  id, type, title, material, color_name, requester_name, fulfiller_name, spool_id, grams, due_days, logistics_note, status
) values
  (
    'aaaa1111-1111-4111-8111-111111111101',
    'print_order',
    'Set de 16 adaptadores de detalle 0.2mm para luminarias',
    'PLA',
    'Gris Primer',
    'Sofi (Estudio Forma)',
    'Lucas (ForgeMini)',
    '22222222-2222-4222-8222-222222222201',
    220,
    2,
    'Asignacion directa a Lucas (ForgeMini): requiere boquilla 0.2mm en Bambu A1 Mini y stock de PLA Gris Primer.',
    'completed'
  ),
  (
    'aaaa2222-2222-4222-8222-222222222202',
    'print_order',
    'Carcasa rigida con bisagra para maletin de miniaturas',
    'PETG',
    'Negro Carbono',
    'Lucas (ForgeMini)',
    'Ema (TechPrint)',
    '33333333-3333-4333-8333-333333333301',
    180,
    3,
    'Asignacion directa a Ema (TechPrint): requiere camara cerrada Bambu X1C y PETG Negro Carbono.',
    'completed'
  ),
  (
    'aaaa3333-3333-4333-8333-333333333303',
    'print_order',
    'Bandejas organizadoras esteticas para escritorio de taller',
    'PLA',
    'Terracota Mate',
    'Ema (TechPrint)',
    'Sofi (Estudio Forma)',
    '11111111-1111-4111-8111-111111111101',
    240,
    2,
    'Asignacion directa a Sofi (Estudio Forma): acabado deco en PLA Terracota Mate con Bambu A1 + AMS.',
    'completed'
  );

-- 1 compensacion historica de ejemplo para poblar el historial del circulo
insert into public.settlements (
  id, cycle_description, grams_cancelled, participants_count
) values
  (
    'bbbb1111-1111-4111-8111-111111111101',
    'Sofi (Estudio Forma) -> Valen (ProtoLab) -> Ema (TechPrint) -> Sofi (Estudio Forma)',
    360,
    3
  );

-- ════════════════════════════════════════════════════════
--  MotoServ — Supabase schema (updated)
--  Run this in: Supabase Dashboard → SQL Editor → New Query
-- ════════════════════════════════════════════════════════

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ─── Workshops (service centres) ──────────────────────────────────────────────
create table workshops (
  id          uuid primary key default uuid_generate_v4(),
  name        text not null,
  admin_code  text unique not null,   -- 6-char uppercase invite code
  address     text,
  phone       text,
  email       text,
  logo_url    text,
  created_at  timestamptz default now()
);

-- ─── User ↔ Workshop association ──────────────────────────────────────────────
create table user_workshops (
  user_id               uuid references auth.users(id) on delete cascade,
  workshop_id           uuid references workshops(id)  on delete cascade,
  role                  text default 'client',          -- 'client' | 'admin'
  notifications_enabled boolean default true,
  km_reminder_enabled   boolean default true,
  joined_at             timestamptz default now(),
  primary key (user_id, workshop_id)
);

-- ─── Vehicles ─────────────────────────────────────────────────────────────────
create table vehicles (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid references auth.users(id) on delete cascade,
  workshop_id     uuid references workshops(id),
  make            text not null,               -- ex: BMW
  model           text not null,               -- ex: R 1250 GS
  year            int,
  vin             text,
  current_km      int default 0,
  km_updated_at   timestamptz default now(),
  bluetooth_id    text,
  last_calibrated_at timestamptz,
  last_calibrated_km int,
  created_at      timestamptz default now()
);

-- ─── Appointments ─────────────────────────────────────────────────────────────
create table appointments (
  id                        uuid primary key default uuid_generate_v4(),
  workshop_id               uuid references workshops(id),
  vehicle_id                uuid references vehicles(id) on delete cascade,
  user_id                   uuid references auth.users(id) on delete cascade,
  service_type              text not null,
  service_description       text,
  notes                     text,
  scheduled_at              timestamptz not null,
  km_at_service             int,
  price                     numeric(10,2),
  status                    text default 'pending',       -- pending|confirmed|completed|cancelled
  payment_status            text default 'unpaid',        -- unpaid|paid
  stripe_payment_intent_id  text,
  receipt_url               text,
  technician                text,
  created_at                timestamptz default now()
);

-- ─── Parts log ────────────────────────────────────────────────────────────────
create table parts_log (
  id               uuid primary key default uuid_generate_v4(),
  vehicle_id       uuid references vehicles(id) on delete cascade,
  part_name        text not null,
  replaced_at_km   int not null,
  interval_km      int not null,                -- recommended replacement interval
  next_km          int generated always as (replaced_at_km + interval_km) stored,
  notes            text,
  created_at       timestamptz default now()
);

-- ─── KM history ───────────────────────────────────────────────────────────────
create table km_updates (
  id           uuid primary key default uuid_generate_v4(),
  vehicle_id   uuid references vehicles(id) on delete cascade,
  km           int not null,
  recorded_at  timestamptz default now()
);

-- ─── Workshop service slot configuration ─────────────────────────────────────
-- Optional: if workshops want to block out specific dates/times
create table workshop_blocked_slots (
  id           uuid primary key default uuid_generate_v4(),
  workshop_id  uuid references workshops(id) on delete cascade,
  blocked_date date not null,
  start_time   time,   -- null = whole day blocked
  end_time     time,
  reason       text,
  created_at   timestamptz default now()
);

-- ════════════════════════════════════════════════════════
--  Row Level Security (RLS)
-- ════════════════════════════════════════════════════════

alter table workshops               enable row level security;
alter table user_workshops          enable row level security;
alter table vehicles                enable row level security;
alter table appointments            enable row level security;
alter table parts_log               enable row level security;
alter table km_updates              enable row level security;
alter table workshop_blocked_slots  enable row level security;

-- Workshops: readable by members
create policy "workshop_read" on workshops
  for select using (
    id in (
      select workshop_id from user_workshops where user_id = auth.uid()
    )
  );

-- Vehicles: own vehicles only
create policy "vehicle_select" on vehicles
  for select using (user_id = auth.uid());

create policy "vehicle_insert" on vehicles
  for insert with check (user_id = auth.uid());

create policy "vehicle_update" on vehicles
  for update using (user_id = auth.uid());

-- Appointments: own appointments
create policy "appointment_select" on appointments
  for select using (user_id = auth.uid());

create policy "appointment_insert" on appointments
  for insert with check (user_id = auth.uid());

create policy "appointment_update" on appointments
  for update using (user_id = auth.uid());

-- Parts log: own vehicle parts
create policy "parts_select" on parts_log
  for select using (
    vehicle_id in (select id from vehicles where user_id = auth.uid())
  );

create policy "parts_insert" on parts_log
  for insert with check (
    vehicle_id in (select id from vehicles where user_id = auth.uid())
  );

-- KM updates: own vehicle
create policy "km_select" on km_updates
  for select using (
    vehicle_id in (select id from vehicles where user_id = auth.uid())
  );

create policy "km_insert" on km_updates
  for insert with check (
    vehicle_id in (select id from vehicles where user_id = auth.uid())
  );

-- User workshops: own associations
create policy "user_workshops_select" on user_workshops
  for select using (user_id = auth.uid());

create policy "user_workshops_insert" on user_workshops
  for insert with check (user_id = auth.uid());

-- Workshop blocked slots: readable by workshop members
create policy "blocked_slots_read" on workshop_blocked_slots
  for select using (
    workshop_id in (
      select workshop_id from user_workshops where user_id = auth.uid()
    )
  );

-- ════════════════════════════════════════════════════════
--  Sample workshop data (for testing)
-- ════════════════════════════════════════════════════════
insert into workshops (name, admin_code, address, phone, email)
values ('BMW Moto Service București', 'BMW001', 'Str. Exemplu 1, București', '0721000000', 'service@bmwmoto.ro');

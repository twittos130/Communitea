-- Akinza : schéma initial
--
-- Principes :
--  * Les données sensibles (religion, orientation) vivent dans `sensitive_profiles`,
--    séparée de `profiles`, avec un accès limité à son propriétaire (RGPD art. 9).
--  * Row Level Security activée sur toutes les tables.
--  * Les référentiels (religions, régions, pays) sont lisibles par tous et
--    remplis par `supabase/seed.sql` (généré depuis packages/shared).

-- ---------------------------------------------------------------------------
-- Référentiels
-- ---------------------------------------------------------------------------

create table public.religions (
  id text primary key,
  parent_id text references public.religions (id),
  root_id text not null,
  level smallint not null check (level >= 1),
  label text not null
);

create table public.regions (
  id text primary key,
  label text not null,
  required_language text
);

create table public.countries (
  code char(2) primary key,
  label text not null,
  region_id text not null references public.regions (id)
);

alter table public.religions enable row level security;
alter table public.regions enable row level security;
alter table public.countries enable row level security;

create policy "référentiel lisible par tous" on public.religions for select using (true);
create policy "référentiel lisible par tous" on public.regions for select using (true);
create policy "référentiel lisible par tous" on public.countries for select using (true);

-- ---------------------------------------------------------------------------
-- Profils
-- ---------------------------------------------------------------------------

create type public.gender as enum ('femme', 'homme');
create type public.match_queue as enum ('general', 'lgbt');
create type public.activity_type as enum ('diner', 'verre-cafe', 'celebration', 'sport');

-- Données non sensibles du membre.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text not null,
  birth_date date not null check (birth_date <= current_date - interval '18 years'),
  gender public.gender not null,
  city text not null default 'paris',
  origin_country char(2) references public.countries (code),
  second_origin_country char(2) references public.countries (code),
  languages text[] not null default '{fr}',
  created_at timestamptz not null default now()
);

-- Données sensibles : accessibles uniquement par le membre lui-même
-- et par les fonctions serveur (matching) via la clé service_role.
create table public.sensitive_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  religion_id text references public.religions (id),
  match_queue public.match_queue not null default 'general',
  updated_at timestamptz not null default now()
);

-- Trace horodatée de chaque consentement (donnée sensible par donnée sensible).
create type public.consent_kind as enum ('religion', 'orientation', 'cgu');

create table public.consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind public.consent_kind not null,
  granted_at timestamptz not null default now(),
  withdrawn_at timestamptz
);

-- Ce que le membre recherche pour ses tables.
create table public.preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  wanted_religion_root text references public.religions (id), -- critère strict
  wanted_region_id text references public.regions (id),       -- critère indicatif
  activities public.activity_type[] not null default '{diner,verre-cafe,celebration,sport}',
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.sensitive_profiles enable row level security;
alter table public.consents enable row level security;
alter table public.preferences enable row level security;

create policy "le membre gère son profil" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "le membre gère ses données sensibles" on public.sensitive_profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "le membre lit ses consentements" on public.consents
  for select using (auth.uid() = user_id);
create policy "le membre donne son consentement" on public.consents
  for insert with check (auth.uid() = user_id);
create policy "le membre retire son consentement" on public.consents
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "le membre gère ses préférences" on public.preferences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Lieux, sorties, réservations, tables
-- ---------------------------------------------------------------------------

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text not null,
  city text not null default 'paris',
  kind public.activity_type not null,
  options text[] not null default '{}', -- ex. halal, casher, sans-alcool, vegetarien
  created_at timestamptz not null default now()
);

-- Un créneau ouvert à la réservation (ex. dîner du jeudi 8 janvier, 20 h).
create table public.events (
  id uuid primary key default gen_random_uuid(),
  activity public.activity_type not null,
  city text not null default 'paris',
  starts_at timestamptz not null,
  venue_id uuid references public.venues (id), -- révélé aux membres la veille
  status text not null default 'open' check (status in ('open', 'matching', 'confirmed', 'done', 'cancelled')),
  created_at timestamptz not null default now()
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'booked' check (status in ('booked', 'placed', 'unplaced', 'cancelled', 'attended', 'no-show')),
  is_free_trial boolean not null default false, -- 1re sortie offerte du premier mois
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);

-- Une table formée par le matching pour une sortie.
create table public.event_tables (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  score integer not null default 0,
  warnings text[] not null default '{}',
  validated_by_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.event_table_members (
  table_id uuid not null references public.event_tables (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (table_id, user_id)
);

-- Signalements et blocages : critère strict du matching.
create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  reason text,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

alter table public.venues enable row level security;
alter table public.events enable row level security;
alter table public.bookings enable row level security;
alter table public.event_tables enable row level security;
alter table public.event_table_members enable row level security;
alter table public.blocks enable row level security;

create policy "sorties visibles par les membres connectés" on public.events
  for select to authenticated using (true);

create policy "le membre gère ses réservations" on public.bookings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "le membre voit ses tables" on public.event_tables
  for select using (
    exists (
      select 1 from public.event_table_members m
      where m.table_id = event_tables.id and m.user_id = auth.uid()
    )
  );

create policy "le membre voit sa propre place" on public.event_table_members
  for select using (auth.uid() = user_id);

create policy "le membre gère ses blocages" on public.blocks
  for all using (auth.uid() = blocker_id) with check (auth.uid() = blocker_id);

-- Le lieu n'est lisible qu'une fois révélé, par les membres placés à une table de la sortie.
create policy "lieu visible par les membres placés" on public.venues
  for select using (
    exists (
      select 1
      from public.events e
      join public.event_tables t on t.event_id = e.id
      join public.event_table_members m on m.table_id = t.id
      where e.venue_id = venues.id
        and m.user_id = auth.uid()
        and e.starts_at - interval '1 day' <= now()
    )
  );

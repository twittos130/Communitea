-- Après la sortie : « Qui aimeriez-vous revoir ? », signalements et cercle.
--
--   * Une fois la sortie commencée, chaque convive peut dire qui il aimerait revoir.
--     Le choix est secret ; seul un choix réciproque est révélé aux deux personnes
--     (« Mon cercle ») et rapproche leurs tables au prochain matching.
--   * Un signalement bloque aussitôt la personne (elles ne seront plus jamais à la
--     même table) et arrive dans l'espace admin.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.outing_feedback (
  user_id uuid not null references public.profiles (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  submitted_at timestamptz not null default now(),
  primary key (user_id, event_id)
);

create table public.see_again (
  from_user uuid not null references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_user, to_user, event_id),
  check (from_user <> to_user)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  event_id uuid references public.events (id) on delete set null,
  reason text not null check (reason in ('comportement', 'propos', 'absence', 'faux-profil', 'autre')),
  details text check (char_length(details) <= 1000),
  handled_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.outing_feedback enable row level security;
alter table public.see_again enable row level security;
alter table public.reports enable row level security;

-- Lecture de ses propres lignes ; les écritures passent par les fonctions ci-dessous.
create policy "le membre voit ses retours" on public.outing_feedback
  for select using (auth.uid() = user_id);
create policy "le membre voit ses propres choix" on public.see_again
  for select using (auth.uid() = from_user);
create policy "le membre voit ses signalements" on public.reports
  for select using (auth.uid() = reporter_id);

grant select on public.outing_feedback, public.see_again, public.reports to authenticated;

-- ---------------------------------------------------------------------------
-- Les convives d'une sortie passée (pour le retour)
-- ---------------------------------------------------------------------------

-- Vrai si le membre et p_other étaient à la même table validée de cette sortie, déjà commencée.
create function public.shared_past_table(p_event uuid, p_other uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.event_tables t
    join public.events e on e.id = t.event_id
    join public.event_table_members me on me.table_id = t.id and me.user_id = auth.uid()
    join public.event_table_members other on other.table_id = t.id and other.user_id = p_other
    where t.event_id = p_event and t.validated_by_admin and e.starts_at <= now() and p_other <> auth.uid()
  );
$$;

revoke all on function public.shared_past_table(uuid, uuid) from public, anon, authenticated;

-- Prénom et pays des convives, seulement une fois la sortie commencée.
create function public.my_past_companions(p_event uuid)
returns table (user_id uuid, first_name text, origin_country char(2), wants_to_see_again boolean)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.first_name, p.origin_country,
    exists (select 1 from public.see_again s where s.from_user = auth.uid() and s.to_user = p.id and s.event_id = p_event)
  from public.event_tables t
  join public.events e on e.id = t.event_id
  join public.event_table_members me on me.table_id = t.id and me.user_id = auth.uid()
  join public.event_table_members m on m.table_id = t.id and m.user_id <> auth.uid()
  join public.profiles p on p.id = m.user_id
  where t.event_id = p_event and t.validated_by_admin and e.starts_at <= now()
  order by p.first_name;
$$;

-- Dernière sortie passée (moins de 7 jours) sur laquelle le membre n'a pas encore donné son avis.
create function public.my_pending_feedback()
returns table (event_id uuid, activity public.activity_type, starts_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select e.id, e.activity, e.starts_at
  from public.event_table_members m
  join public.event_tables t on t.id = m.table_id and t.validated_by_admin
  join public.events e on e.id = t.event_id
  where m.user_id = auth.uid()
    and e.starts_at <= now() - interval '2 hours'
    and e.starts_at > now() - interval '7 days'
    and not exists (select 1 from public.outing_feedback f where f.user_id = auth.uid() and f.event_id = e.id)
  order by e.starts_at desc
  limit 1;
$$;

-- ---------------------------------------------------------------------------
-- Donner son avis
-- ---------------------------------------------------------------------------

-- Enregistre les personnes que le membre aimerait revoir. Renvoie les prénoms de celles
-- dont le choix est réciproque (le cercle s'agrandit).
create function public.submit_outing_feedback(p_event uuid, p_see_again uuid[])
returns text[]
language plpgsql
security definer
set search_path = public
as $$
declare
  v_other uuid;
begin
  if auth.uid() is null then
    raise exception 'non connecté' using errcode = '42501';
  end if;

  foreach v_other in array coalesce(p_see_again, '{}') loop
    if not public.shared_past_table(p_event, v_other) then
      raise exception 'convive inconnu' using errcode = '42501';
    end if;
  end loop;

  delete from public.see_again where from_user = auth.uid() and event_id = p_event;
  insert into public.see_again (from_user, to_user, event_id)
  select auth.uid(), x, p_event from unnest(coalesce(p_see_again, '{}')) x;

  insert into public.outing_feedback (user_id, event_id) values (auth.uid(), p_event)
  on conflict (user_id, event_id) do update set submitted_at = now();

  return coalesce((
    select array_agg(p.first_name order by p.first_name)
    from public.see_again mine
    join public.see_again theirs
      on theirs.from_user = mine.to_user and theirs.to_user = mine.from_user and theirs.event_id = mine.event_id
    join public.profiles p on p.id = mine.to_user
    where mine.from_user = auth.uid() and mine.event_id = p_event
  ), '{}');
end;
$$;

-- Signale un convive : le signalement part à l'admin et la personne est bloquée.
create function public.report_member(p_event uuid, p_user uuid, p_reason text, p_details text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.shared_past_table(p_event, p_user) then
    raise exception 'convive inconnu' using errcode = '42501';
  end if;

  insert into public.reports (reporter_id, reported_id, event_id, reason, details)
  values (auth.uid(), p_user, p_event, p_reason, nullif(trim(p_details), ''));

  insert into public.blocks (blocker_id, blocked_id, reason)
  values (auth.uid(), p_user, 'signalement')
  on conflict (blocker_id, blocked_id) do nothing;

  -- On ne garde pas l'envie de revoir quelqu'un qu'on vient de signaler.
  delete from public.see_again where from_user = auth.uid() and to_user = p_user;
end;
$$;

-- Mon cercle : les personnes avec qui l'envie de se revoir est réciproque.
create function public.my_circle()
returns table (first_name text, origin_country char(2), met_at timestamptz, activity public.activity_type)
language sql
stable
security definer
set search_path = public
as $$
  select distinct on (p.id) p.first_name, p.origin_country, e.starts_at, e.activity
  from public.see_again mine
  join public.see_again theirs
    on theirs.from_user = mine.to_user and theirs.to_user = mine.from_user and theirs.event_id = mine.event_id
  join public.profiles p on p.id = mine.to_user
  join public.events e on e.id = mine.event_id
  where mine.from_user = auth.uid()
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = p.id) or (b.blocker_id = p.id and b.blocked_id = auth.uid())
    )
  order by p.id, e.starts_at desc;
$$;

revoke all on function public.my_past_companions(uuid) from public, anon;
revoke all on function public.my_pending_feedback() from public, anon;
revoke all on function public.submit_outing_feedback(uuid, uuid[]) from public, anon;
revoke all on function public.report_member(uuid, uuid, text, text) from public, anon;
revoke all on function public.my_circle() from public, anon;
grant execute on function public.my_past_companions(uuid) to authenticated;
grant execute on function public.my_pending_feedback() to authenticated;
grant execute on function public.submit_outing_feedback(uuid, uuid[]) to authenticated;
grant execute on function public.report_member(uuid, uuid, text, text) to authenticated;
grant execute on function public.my_circle() to authenticated;

-- ---------------------------------------------------------------------------
-- Admin : signalements à traiter
-- ---------------------------------------------------------------------------

create function public.admin_reports()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'réservé aux admins' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id,
      'createdAt', r.created_at,
      'reason', r.reason,
      'details', r.details,
      'reporter', rp.first_name,
      'reported', rd.first_name,
      'reportedCount', (select count(*) from public.reports x where x.reported_id = r.reported_id)
    ) order by r.created_at desc)
    from public.reports r
    join public.profiles rp on rp.id = r.reporter_id
    join public.profiles rd on rd.id = r.reported_id
    where r.handled_at is null
  ), '[]');
end;
$$;

create function public.admin_handle_report(p_report uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'réservé aux admins' using errcode = '42501';
  end if;
  update public.reports set handled_at = now() where id = p_report;
end;
$$;

revoke all on function public.admin_reports() from public, anon;
revoke all on function public.admin_handle_report(uuid) from public, anon;
grant execute on function public.admin_reports() to authenticated;
grant execute on function public.admin_handle_report(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Matching : les envies de se revoir entrent dans le score
-- ---------------------------------------------------------------------------

-- Le type de retour change : il faut recréer la fonction.
drop function public.matching_pool(uuid);

create function public.matching_pool(p_event uuid)
returns table (
  id uuid,
  gender public.gender,
  queue public.match_queue,
  religion_id text,
  wanted_religion_root text,
  country_code char(2),
  languages text[],
  age integer,
  blocked uuid[],
  met_before uuid[],
  wants_to_see_again uuid[]
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.id,
    p.gender,
    s.match_queue,
    s.religion_id,
    pr.wanted_religion_root,
    p.origin_country,
    p.languages,
    date_part('year', age(e.starts_at::date, p.birth_date))::integer,
    coalesce((select array_agg(b.blocked_id) from public.blocks b where b.blocker_id = p.id), '{}'),
    coalesce((
      select array_agg(distinct other.user_id)
      from public.event_table_members mine
      join public.event_tables t on t.id = mine.table_id and t.validated_by_admin
      join public.events past on past.id = t.event_id and past.starts_at < e.starts_at
      join public.event_table_members other on other.table_id = mine.table_id and other.user_id <> p.id
      where mine.user_id = p.id
    ), '{}'),
    coalesce((select array_agg(distinct sa.to_user) from public.see_again sa where sa.from_user = p.id), '{}')
  from public.bookings bk
  join public.events e on e.id = bk.event_id
  join public.profiles p on p.id = bk.user_id
  join public.sensitive_profiles s on s.user_id = p.id
  join public.preferences pr on pr.user_id = p.id
  where bk.event_id = p_event
    and bk.status = 'booked'
    and s.religion_id is not null
    and pr.wanted_religion_root is not null
    and p.origin_country is not null
    and exists (
      select 1 from public.consents c
      where c.user_id = p.id and c.kind = 'religion' and c.withdrawn_at is null
    )
    and (
      s.match_queue = 'general'
      or exists (
        select 1 from public.consents c
        where c.user_id = p.id and c.kind = 'orientation' and c.withdrawn_at is null
      )
    );
$$;

revoke all on function public.matching_pool(uuid) from public, anon, authenticated;
grant execute on function public.matching_pool(uuid) to service_role;

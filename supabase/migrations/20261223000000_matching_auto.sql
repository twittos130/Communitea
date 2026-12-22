-- Matching automatique, validé par un admin.
--
-- Déroulé :
--   1. Toutes les heures, pg_cron appelle la fonction Edge `matching` (voir supabase/cron/matching.sql).
--   2. Elle prend chaque sortie encore ouverte qui commence dans moins de 48 h,
--      charge les réservations (matching_pool), forme les tables avec packages/matching
--      et enregistre une proposition (save_matching). La sortie passe en « matching ».
--   3. Un admin relit la proposition dans l'appli (admin_matching_review),
--      puis la valide (admin_confirm_event) ou la fait relancer (admin_rerun_matching).
--   4. Une fois validée, les membres voient leur table ; le lieu et les prénoms
--      restent cachés jusqu'à la veille.
--
-- Données sensibles (RGPD art. 9) : la religion et la file ne sortent de la base que
-- vers la fonction Edge (clé secrète, région Paris), jamais vers l'appli ni vers l'admin.

-- ---------------------------------------------------------------------------
-- Admins
-- ---------------------------------------------------------------------------

-- Ajouter un admin depuis l'éditeur SQL de Supabase :
--   insert into public.admins (user_id) select id from auth.users where email = '…';
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

-- Aucune écriture possible depuis l'appli : la liste se gère dans l'éditeur SQL.
create policy "l'admin se voit dans la liste" on public.admins
  for select using (auth.uid() = user_id);

create function public.is_admin() returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Une table n'est visible des membres qu'une fois validée par l'admin
-- ---------------------------------------------------------------------------

-- Raison donnée au membre quand aucune table n'a pu être formée pour lui.
alter table public.bookings
  add column unplaced_reason text
  check (unplaced_reason in ('pool-too-small', 'no-compatible-table', 'profil-incomplet'));

drop policy "le membre voit ses tables" on public.event_tables;
create policy "le membre voit ses tables validées" on public.event_tables
  for select using (
    validated_by_admin
    and exists (
      select 1 from public.event_table_members m
      where m.table_id = event_tables.id and m.user_id = auth.uid()
    )
  );

-- event_table_members garde sa politique (le membre ne voit que sa propre ligne) :
-- y ajouter la condition de validation créerait une récursion avec event_tables.

drop policy "lieu visible par les membres placés" on public.venues;
create policy "lieu visible par les membres placés" on public.venues
  for select using (
    exists (
      select 1
      from public.events e
      join public.event_tables t on t.event_id = e.id
      join public.event_table_members m on m.table_id = t.id
      where e.venue_id = venues.id
        and t.validated_by_admin
        and m.user_id = auth.uid()
        and e.starts_at - interval '1 day' <= now()
    )
  );

create or replace function public.my_table_companions(p_event uuid)
returns table (
  seat integer,
  revealed boolean,
  first_name text,
  origin_country char(2),
  age_from integer,
  languages text[]
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_table uuid;
  v_starts timestamptz;
  v_revealed boolean;
begin
  select m.table_id, e.starts_at
    into v_table, v_starts
  from public.event_table_members m
  join public.event_tables t on t.id = m.table_id
  join public.events e on e.id = t.event_id
  where m.user_id = auth.uid()
    and t.event_id = p_event
    and t.validated_by_admin;

  if v_table is null then
    return;
  end if;

  v_revealed := v_starts - interval '1 day' <= now();

  return query
    select
      (row_number() over (order by md5(p.id::text || v_table::text)))::integer,
      v_revealed,
      case when v_revealed then p.first_name end,
      case when v_revealed then p.origin_country end,
      (floor(date_part('year', age(p.birth_date)) / 5) * 5)::integer,
      p.languages
    from public.event_table_members m
    join public.profiles p on p.id = m.user_id
    where m.table_id = v_table
      and m.user_id <> auth.uid();
end;
$$;

-- ---------------------------------------------------------------------------
-- Fonctions du robot de matching (clé secrète uniquement)
-- ---------------------------------------------------------------------------

-- Sorties à traiter : encore ouvertes et qui commencent dans moins de p_hours heures.
create function public.events_due_for_matching(p_hours integer default 48)
returns table (id uuid, starts_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select e.id, e.starts_at
  from public.events e
  where e.status = 'open'
    and e.starts_at > now()
    and e.starts_at <= now() + make_interval(hours => p_hours)
  order by e.starts_at;
$$;

-- Les candidats d'une sortie, au format attendu par packages/matching.
-- Seuls les membres au profil complet et au consentement actif sont renvoyés ;
-- les autres seront notés « profil-incomplet » par save_matching.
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
  met_before uuid[]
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
    ), '{}')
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

-- Enregistre la proposition du robot, sans rien montrer aux membres.
-- p_result : {"tables": [{"memberIds": [...], "score": 12, "warnings": [...]}],
--             "unplaced": [{"id": "...", "reason": "pool-too-small"}]}
-- Vérifie à nouveau les règles strictes : si l'une est enfreinte, rien n'est enregistré.
create function public.save_matching(p_event uuid, p_result jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_table jsonb;
  v_table_id uuid;
  v_members uuid[];
  v_count integer := 0;
begin
  select status into v_status from public.events where id = p_event for update;
  if v_status is distinct from 'open' then
    raise exception 'sortie % non ouverte au matching', p_event;
  end if;

  delete from public.event_tables where event_id = p_event and not validated_by_admin;
  update public.bookings set unplaced_reason = null where event_id = p_event;

  for v_table in select * from jsonb_array_elements(coalesce(p_result -> 'tables', '[]')) loop
    select array_agg(x::uuid) into v_members from jsonb_array_elements_text(v_table -> 'memberIds') x;

    if coalesce(array_length(v_members, 1), 0) not between 2 and 6 then
      raise exception 'taille de table invalide';
    end if;

    -- Chaque convive a une réservation active pour cette sortie et n'est placé qu'une fois.
    if (select count(*) from public.bookings b
        where b.event_id = p_event and b.status = 'booked' and b.user_id = any (v_members)) <> array_length(v_members, 1)
       or exists (
        select 1 from public.event_table_members m
        join public.event_tables t on t.id = m.table_id
        where t.event_id = p_event and m.user_id = any (v_members)
      ) then
      raise exception 'convive sans réservation ou placé deux fois';
    end if;

    -- Règles strictes : une seule file et une seule religion souhaitée par table, aucun blocage.
    if (select count(distinct (s.match_queue, pr.wanted_religion_root))
        from public.sensitive_profiles s
        join public.preferences pr on pr.user_id = s.user_id
        where s.user_id = any (v_members)) <> 1
       or exists (
        select 1 from public.blocks b
        where b.blocker_id = any (v_members) and b.blocked_id = any (v_members)
      ) then
      raise exception 'règle stricte du matching enfreinte';
    end if;

    insert into public.event_tables (event_id, score, warnings)
    values (
      p_event,
      coalesce((v_table ->> 'score')::integer, 0),
      coalesce(array(select jsonb_array_elements_text(v_table -> 'warnings')), '{}')
    )
    returning id into v_table_id;

    insert into public.event_table_members (table_id, user_id)
    select v_table_id, unnest(v_members);

    v_count := v_count + 1;
  end loop;

  update public.bookings b
  set unplaced_reason = u.reason
  from jsonb_to_recordset(coalesce(p_result -> 'unplaced', '[]')) as u (id uuid, reason text)
  where b.event_id = p_event and b.user_id = u.id and b.status = 'booked';

  -- Ni placé ni renvoyé par le robot : le profil n'était pas complet.
  update public.bookings b
  set unplaced_reason = 'profil-incomplet'
  where b.event_id = p_event
    and b.status = 'booked'
    and b.unplaced_reason is null
    and not exists (
      select 1 from public.event_table_members m
      join public.event_tables t on t.id = m.table_id
      where t.event_id = p_event and m.user_id = b.user_id
    );

  update public.events set status = 'matching' where id = p_event;
  return v_count;
end;
$$;

-- Secret partagé entre pg_cron et la fonction Edge (créé par supabase/cron/matching.sql).
-- Évite de faire transiter la clé secrète du projet dans la file d'attente de pg_net.
create function public.matching_cron_secret()
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  return (select decrypted_secret from vault.decrypted_secrets where name = 'matching_cron_secret');
end;
$$;

revoke all on function public.events_due_for_matching(integer) from public, anon, authenticated;
revoke all on function public.matching_pool(uuid) from public, anon, authenticated;
revoke all on function public.save_matching(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.matching_cron_secret() from public, anon, authenticated;
grant execute on function public.events_due_for_matching(integer) to service_role;
grant execute on function public.matching_pool(uuid) to service_role;
grant execute on function public.save_matching(uuid, jsonb) to service_role;
grant execute on function public.matching_cron_secret() to service_role;

-- ---------------------------------------------------------------------------
-- Fonctions de l'admin (jamais de religion ni d'orientation)
-- ---------------------------------------------------------------------------

-- Les sorties en attente de validation, avec leurs tables proposées et les personnes non placées.
create function public.admin_matching_review()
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
      'eventId', e.id,
      'activity', e.activity,
      'startsAt', e.starts_at,
      'hasVenue', e.venue_id is not null,
      'tables', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', t.id,
          'score', t.score,
          'warnings', to_jsonb(t.warnings),
          'members', (
            select jsonb_agg(jsonb_build_object(
              'firstName', p.first_name,
              'gender', p.gender,
              'age', date_part('year', age(e.starts_at::date, p.birth_date))::integer,
              'originCountry', p.origin_country
            ) order by p.gender, p.first_name)
            from public.event_table_members m
            join public.profiles p on p.id = m.user_id
            where m.table_id = t.id
          )
        ) order by t.score desc)
        from public.event_tables t
        where t.event_id = e.id
      ), '[]'),
      'unplaced', coalesce((
        select jsonb_agg(jsonb_build_object('firstName', p.first_name, 'reason', b.unplaced_reason) order by p.first_name)
        from public.bookings b
        join public.profiles p on p.id = b.user_id
        where b.event_id = e.id and b.status = 'booked' and b.unplaced_reason is not null
      ), '[]')
    ) order by e.starts_at)
    from public.events e
    where e.status = 'matching'
  ), '[]');
end;
$$;

-- Valide toutes les tables proposées : les membres voient leur table, les autres sont prévenus.
create function public.admin_confirm_event(p_event uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'réservé aux admins' using errcode = '42501';
  end if;

  if (select status from public.events where id = p_event for update) is distinct from 'matching' then
    raise exception 'sortie % pas en attente de validation', p_event;
  end if;

  update public.event_tables set validated_by_admin = true where event_id = p_event;

  update public.bookings b
  set status = case
        when exists (
          select 1 from public.event_table_members m
          join public.event_tables t on t.id = m.table_id
          where t.event_id = p_event and m.user_id = b.user_id
        ) then 'placed'
        else 'unplaced'
      end
  where b.event_id = p_event and b.status = 'booked';

  update public.events set status = 'confirmed' where id = p_event;
end;
$$;

-- Jette la proposition : la sortie redevient ouverte et le robot la reprend au prochain passage.
create function public.admin_rerun_matching(p_event uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'réservé aux admins' using errcode = '42501';
  end if;

  if (select status from public.events where id = p_event for update) is distinct from 'matching' then
    raise exception 'sortie % pas en attente de validation', p_event;
  end if;

  delete from public.event_tables where event_id = p_event and not validated_by_admin;
  update public.bookings set unplaced_reason = null where event_id = p_event;
  update public.events set status = 'open' where id = p_event;
end;
$$;

revoke all on function public.admin_matching_review() from public, anon;
revoke all on function public.admin_confirm_event(uuid) from public, anon;
revoke all on function public.admin_rerun_matching(uuid) from public, anon;
grant execute on function public.admin_matching_review() to authenticated;
grant execute on function public.admin_confirm_event(uuid) to authenticated;
grant execute on function public.admin_rerun_matching(uuid) to authenticated;

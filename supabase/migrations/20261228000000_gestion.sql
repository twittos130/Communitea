-- Gestion complète (CRUD) :
--   * côté membre : relire son profil, retirer un consentement, supprimer son compte ;
--   * côté admin : sorties (lister, modifier, annuler ou supprimer), lieux, membres (suspendre, supprimer).
--
-- Rien ici ne renvoie la religion ni l'orientation à un admin : seulement prénom, âge, genre, pays.

-- ---------------------------------------------------------------------------
-- Suspension d'un membre
-- ---------------------------------------------------------------------------

alter table public.profiles add column suspended_at timestamptz;

-- Un membre suspendu ne peut plus réserver. Recréée à l'identique de 20261224, plus la raison « suspendu ».
create or replace function public.book_event(p_event uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_event public.events%rowtype;
  v_rights text;
begin
  if v_user is null then
    raise exception 'non connecté' using errcode = '42501';
  end if;

  if exists (select 1 from public.profiles where id = v_user and suspended_at is not null) then
    return jsonb_build_object('ok', false, 'reason', 'suspendu');
  end if;

  select * into v_event from public.events where id = p_event;
  if v_event.id is null or v_event.status <> 'open' or v_event.starts_at <= now() + interval '48 hours' then
    return jsonb_build_object('ok', false, 'reason', 'ferme');
  end if;

  -- Profil complet : sans religion souhaitée ni consentement, le matching ne pourrait pas le placer.
  if not exists (
    select 1
    from public.profiles p
    join public.sensitive_profiles s on s.user_id = p.id and s.religion_id is not null
    join public.preferences pr on pr.user_id = p.id and pr.wanted_religion_root is not null
    where p.id = v_user
      and exists (select 1 from public.consents c where c.user_id = v_user and c.kind = 'religion' and c.withdrawn_at is null)
  ) then
    return jsonb_build_object('ok', false, 'reason', 'profil');
  end if;

  if exists (select 1 from public.bookings where event_id = p_event and user_id = v_user and status = 'booked') then
    return jsonb_build_object('ok', true, 'freeTrial',
      (select is_free_trial from public.bookings where event_id = p_event and user_id = v_user));
  end if;

  v_rights := public.my_booking_rights();
  if v_rights = 'aucun' then
    return jsonb_build_object('ok', false, 'reason', 'abonnement');
  end if;

  insert into public.bookings (event_id, user_id, status, is_free_trial)
  values (p_event, v_user, 'booked', v_rights = 'offert')
  on conflict (event_id, user_id) do update
    set status = 'booked', is_free_trial = excluded.is_free_trial, unplaced_reason = null, created_at = now();

  return jsonb_build_object('ok', true, 'freeTrial', v_rights = 'offert');
end;
$$;

-- ---------------------------------------------------------------------------
-- Côté membre
-- ---------------------------------------------------------------------------

-- Tout le profil du membre connecté, pour l'écran « Mon profil » (ses propres données uniquement).
create function public.my_profile()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'firstName', p.first_name,
    'birthDate', p.birth_date,
    'gender', p.gender,
    'city', p.city,
    'originCountry', p.origin_country,
    'secondOriginCountry', p.second_origin_country,
    'languages', p.languages,
    'verified', p.verified_at is not null,
    'suspended', p.suspended_at is not null,
    'religionId', s.religion_id,
    'queue', coalesce(s.match_queue::text, 'general'),
    'wantedReligionRoot', pr.wanted_religion_root,
    'wantedRegionId', pr.wanted_region_id,
    'activities', coalesce(to_jsonb(pr.activities), '[]'::jsonb),
    'consents', coalesce((
      select jsonb_agg(distinct c.kind) from public.consents c
      where c.user_id = p.id and c.withdrawn_at is null
    ), '[]'::jsonb),
    'subscribed', public.has_active_subscription(p.id)
  )
  from public.profiles p
  left join public.sensitive_profiles s on s.user_id = p.id
  left join public.preferences pr on pr.user_id = p.id
  where p.id = auth.uid();
$$;

-- Retire un consentement (religion ou orientation) et efface aussitôt la donnée qu'il couvrait.
create function public.withdraw_consent(p_kind public.consent_kind)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or p_kind = 'cgu' then
    raise exception 'non autorisé' using errcode = '42501';
  end if;

  if p_kind = 'religion' then
    update public.sensitive_profiles set religion_id = null, updated_at = now() where user_id = auth.uid();
  else
    update public.sensitive_profiles set match_queue = 'general', updated_at = now() where user_id = auth.uid();
  end if;

  update public.consents set withdrawn_at = now()
  where user_id = auth.uid() and kind = p_kind and withdrawn_at is null;
end;
$$;

-- Le membre peut effacer ses propres selfies (avant de supprimer son compte).
create policy "le membre supprime ses selfies" on storage.objects
  for delete to authenticated
  using (bucket_id = 'selfies' and (storage.foldername(name))[1] = auth.uid()::text);

-- Supprime le compte et, par cascade, toutes les données du membre (profil, données sensibles,
-- réservations, messages…). Refusé tant qu'un abonnement est actif : il faut d'abord le résilier.
create function public.delete_my_account()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'non connecté' using errcode = '42501';
  end if;
  if public.has_active_subscription(auth.uid()) then
    return jsonb_build_object('ok', false, 'reason', 'abonnement');
  end if;
  delete from auth.users where id = auth.uid();
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin : sorties
-- ---------------------------------------------------------------------------

-- Sorties à venir et du dernier mois, avec leur lieu et le nombre de réservations actives.
create function public.admin_list_events()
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
      'id', e.id,
      'activity', e.activity,
      'startsAt', e.starts_at,
      'status', e.status,
      'venueId', e.venue_id,
      'venueName', v.name,
      'bookings', (select count(*) from public.bookings b
                   where b.event_id = e.id and b.status in ('booked', 'placed', 'unplaced', 'attended', 'no-show'))
    ) order by e.starts_at)
    from public.events e
    left join public.venues v on v.id = e.venue_id
    where e.starts_at > now() - interval '30 days'
  ), '[]'::jsonb);
end;
$$;

-- Création avec un lieu facultatif (remplace la version à deux paramètres).
drop function public.admin_create_event(public.activity_type, timestamptz);

create function public.admin_create_event(p_activity public.activity_type, p_starts_at timestamptz, p_venue uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'réservé aux admins' using errcode = '42501';
  end if;
  if p_starts_at <= now() + interval '48 hours' then
    raise exception 'une sortie se crée au moins 48 h à l''avance';
  end if;

  insert into public.events (activity, starts_at, venue_id) values (p_activity, p_starts_at, p_venue) returning id into v_id;
  return v_id;
end;
$$;

-- Modifie une sortie. Renvoie {"ok": true} ou {"ok": false, "reason": ...} :
--   « terminee »   : sortie passée, annulée ou terminée ;
--   « date »       : la nouvelle date est à moins de 48 h, ou la date change alors que le matching a commencé ;
--   « activite »   : l'activité change alors que des membres ont déjà réservé.
create function public.admin_update_event(p_event uuid, p_activity public.activity_type, p_starts_at timestamptz, p_venue uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.events%rowtype;
  v_has_bookings boolean;
begin
  if not public.is_admin() then
    raise exception 'réservé aux admins' using errcode = '42501';
  end if;

  select * into v_event from public.events where id = p_event for update;
  if v_event.id is null or v_event.status in ('done', 'cancelled') or v_event.starts_at <= now() then
    return jsonb_build_object('ok', false, 'reason', 'terminee');
  end if;

  if p_starts_at <> v_event.starts_at
     and (v_event.status <> 'open' or p_starts_at <= now() + interval '48 hours') then
    return jsonb_build_object('ok', false, 'reason', 'date');
  end if;

  v_has_bookings := exists (select 1 from public.bookings where event_id = p_event and status <> 'cancelled');
  if p_activity <> v_event.activity and v_has_bookings then
    return jsonb_build_object('ok', false, 'reason', 'activite');
  end if;

  update public.events
  set activity = p_activity, starts_at = p_starts_at, venue_id = p_venue
  where id = p_event;

  -- Les membres inscrits sont prévenus d'un changement d'horaire.
  if p_starts_at <> v_event.starts_at then
    perform public.enqueue_notification(
      b.user_id, 'sortie-modifiee', p_event::text || ':' || extract(epoch from p_starts_at)::bigint::text,
      'Votre sortie change d''horaire',
      'L''horaire de votre sortie a été modifié. Retrouvez la nouvelle date dans l''appli.',
      '/sorties')
    from public.bookings b
    where b.event_id = p_event and b.status = 'booked';
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

-- Supprime une sortie sans réservation, ou l'annule (et prévient les inscrits) s'il y en a.
-- Une 1re sortie offerte annulée redevient disponible (my_booking_rights ignore les réservations annulées).
create function public.admin_cancel_event(p_event uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event public.events%rowtype;
begin
  if not public.is_admin() then
    raise exception 'réservé aux admins' using errcode = '42501';
  end if;

  select * into v_event from public.events where id = p_event for update;
  if v_event.id is null or v_event.status in ('done', 'cancelled') or v_event.starts_at <= now() then
    return jsonb_build_object('ok', false, 'reason', 'terminee');
  end if;

  if not exists (select 1 from public.bookings where event_id = p_event and status <> 'cancelled') then
    delete from public.events where id = p_event;
    return jsonb_build_object('ok', true, 'deleted', true);
  end if;

  perform public.enqueue_notification(
    b.user_id, 'sortie-annulee', p_event::text,
    'Sortie annulée',
    'Nous sommes désolés : votre sortie a dû être annulée. Votre réservation est libérée.',
    '/sorties')
  from public.bookings b
  where b.event_id = p_event and b.status in ('booked', 'placed', 'unplaced');

  update public.bookings set status = 'cancelled' where event_id = p_event and status <> 'cancelled';
  update public.events set status = 'cancelled' where id = p_event;
  return jsonb_build_object('ok', true, 'deleted', false);
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin : lieux (CRUD direct sur la table, réservé aux admins par la RLS)
-- ---------------------------------------------------------------------------

create policy "l'admin voit les lieux" on public.venues
  for select to authenticated using (public.is_admin());
create policy "l'admin crée les lieux" on public.venues
  for insert to authenticated with check (public.is_admin());
create policy "l'admin modifie les lieux" on public.venues
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "l'admin supprime les lieux" on public.venues
  for delete to authenticated using (public.is_admin());

grant insert (name, address, city, kind, options), update (name, address, city, kind, options), delete
  on public.venues to authenticated;

-- ---------------------------------------------------------------------------
-- Admin : membres
-- ---------------------------------------------------------------------------

-- Liste des membres (200 au plus), filtrée par prénom. Jamais de religion ni d'orientation.
create function public.admin_list_members(p_search text default null)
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
    select jsonb_agg(m order by m->>'createdAt' desc)
    from (
      select jsonb_build_object(
        'id', p.id,
        'firstName', p.first_name,
        'age', extract(year from age(p.birth_date))::int,
        'gender', p.gender,
        'originCountry', p.origin_country,
        'createdAt', p.created_at,
        'verified', p.verified_at is not null,
        'suspended', p.suspended_at is not null,
        'admin', exists (select 1 from public.admins a where a.user_id = p.id),
        'subscribed', public.has_active_subscription(p.id),
        'outings', (select count(*) from public.bookings b where b.user_id = p.id and b.status in ('placed', 'attended')),
        'reports', (select count(*) from public.reports r where r.reported_id = p.id)
      ) as m
      from public.profiles p
      where p_search is null or p_search = '' or p.first_name ilike '%' || p_search || '%'
      order by p.created_at desc
      limit 200
    ) s
  ), '[]'::jsonb);
end;
$$;

-- Suspend (et libère ses réservations à venir) ou rétablit un membre.
create function public.admin_set_suspended(p_user uuid, p_suspended boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'réservé aux admins' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'impossible de se suspendre soi-même';
  end if;

  update public.profiles set suspended_at = case when p_suspended then now() end where id = p_user;

  if p_suspended then
    update public.bookings b set status = 'cancelled'
    from public.events e
    where b.event_id = e.id and b.user_id = p_user and b.status = 'booked' and e.status = 'open';
  end if;
end;
$$;

-- Supprime un membre et toutes ses données. Renvoie les chemins de selfies à effacer du stockage
-- (l'appli s'en charge). Refusé pour soi-même, un autre admin ou un abonnement actif.
create function public.admin_delete_member(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_paths text[];
begin
  if not public.is_admin() then
    raise exception 'réservé aux admins' using errcode = '42501';
  end if;
  if p_user = auth.uid() or exists (select 1 from public.admins where user_id = p_user) then
    return jsonb_build_object('ok', false, 'reason', 'admin');
  end if;
  if public.has_active_subscription(p_user) then
    return jsonb_build_object('ok', false, 'reason', 'abonnement');
  end if;

  select coalesce(array_agg(photo_path), '{}') into v_paths
  from public.verifications where user_id = p_user and photo_path is not null;

  delete from auth.users where id = p_user;
  return jsonb_build_object('ok', true, 'photoPaths', to_jsonb(v_paths));
end;
$$;

-- ---------------------------------------------------------------------------
-- Droits d'exécution
-- ---------------------------------------------------------------------------

revoke all on function public.my_profile() from public, anon;
revoke all on function public.withdraw_consent(public.consent_kind) from public, anon;
revoke all on function public.delete_my_account() from public, anon;
revoke all on function public.admin_list_events() from public, anon;
revoke all on function public.admin_create_event(public.activity_type, timestamptz, uuid) from public, anon;
revoke all on function public.admin_update_event(uuid, public.activity_type, timestamptz, uuid) from public, anon;
revoke all on function public.admin_cancel_event(uuid) from public, anon;
revoke all on function public.admin_list_members(text) from public, anon;
revoke all on function public.admin_set_suspended(uuid, boolean) from public, anon;
revoke all on function public.admin_delete_member(uuid) from public, anon;

grant execute on function public.my_profile() to authenticated;
grant execute on function public.withdraw_consent(public.consent_kind) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.admin_list_events() to authenticated;
grant execute on function public.admin_create_event(public.activity_type, timestamptz, uuid) to authenticated;
grant execute on function public.admin_update_event(uuid, public.activity_type, timestamptz, uuid) to authenticated;
grant execute on function public.admin_cancel_event(uuid) to authenticated;
grant execute on function public.admin_list_members(text) to authenticated;
grant execute on function public.admin_set_suspended(uuid, boolean) to authenticated;
grant execute on function public.admin_delete_member(uuid) to authenticated;

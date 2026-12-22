-- Réservation des sorties, 1re sortie offerte et abonnement Stripe.
--
-- Règles :
--   * Une sortie se réserve jusqu'à 48 h avant son début (ensuite le matching tourne).
--   * 1re sortie offerte : réservée pendant le premier mois après l'inscription,
--     une seule fois (une réservation annulée ne la consomme pas).
--   * Ensuite, il faut un abonnement actif (4,99 €/mois), tenu à jour par le webhook Stripe.
--   * Le membre ne peut plus écrire directement dans `bookings` : tout passe par
--     book_event / cancel_booking, qui appliquent ces règles côté serveur.

-- ---------------------------------------------------------------------------
-- Réservations : lecture seule pour le membre
-- ---------------------------------------------------------------------------

drop policy "le membre gère ses réservations" on public.bookings;
create policy "le membre voit ses réservations" on public.bookings
  for select using (auth.uid() = user_id);

revoke insert, update, delete on public.bookings from authenticated;

-- ---------------------------------------------------------------------------
-- Abonnements
-- ---------------------------------------------------------------------------

create table public.subscriptions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  -- Statuts Stripe : active, trialing, past_due, canceled, unpaid, incomplete…
  status text not null default 'none',
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

create policy "le membre voit son abonnement" on public.subscriptions
  for select using (auth.uid() = user_id);

grant select on public.subscriptions to authenticated;

create function public.has_active_subscription(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = p_user
      and s.status in ('active', 'trialing')
      and (s.current_period_end is null or s.current_period_end > now())
  );
$$;

revoke all on function public.has_active_subscription(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Droits du membre : offert, abonné, ou rien
-- ---------------------------------------------------------------------------

-- « offert » : la 1re sortie est encore disponible ; « abonne » ; « aucun ».
create function public.my_booking_rights()
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_created timestamptz;
begin
  if public.has_active_subscription(auth.uid()) then
    return 'abonne';
  end if;

  select created_at into v_created from public.profiles where id = auth.uid();
  if v_created is not null
     and v_created > now() - interval '30 days'
     and not exists (
       select 1 from public.bookings b
       where b.user_id = auth.uid() and b.is_free_trial and b.status <> 'cancelled'
     ) then
    return 'offert';
  end if;

  return 'aucun';
end;
$$;

-- Réserve une sortie. Renvoie {"ok": true, "freeTrial": bool}
-- ou {"ok": false, "reason": "ferme" | "profil" | "abonnement"}.
create function public.book_event(p_event uuid)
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

  -- Déjà réservée : rien à faire.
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

-- Annule une réservation tant que la sortie est encore ouverte (plus de 48 h avant).
create function public.cancel_booking(p_event uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.bookings b
  set status = 'cancelled'
  from public.events e
  where b.event_id = p_event
    and e.id = b.event_id
    and b.user_id = auth.uid()
    and b.status = 'booked'
    and e.status = 'open'
    and e.starts_at > now() + interval '48 hours';

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'ferme');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.my_booking_rights() from public, anon;
revoke all on function public.book_event(uuid) from public, anon;
revoke all on function public.cancel_booking(uuid) from public, anon;
grant execute on function public.my_booking_rights() to authenticated;
grant execute on function public.book_event(uuid) to authenticated;
grant execute on function public.cancel_booking(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Fonctions de la fonction Edge `stripe` (clé secrète uniquement)
-- ---------------------------------------------------------------------------

-- Identifiant client Stripe déjà connu pour ce membre, s'il existe.
create function public.stripe_customer_of(p_user uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select stripe_customer_id from public.subscriptions where user_id = p_user;
$$;

-- Enregistre l'état d'un abonnement reçu de Stripe.
-- p_user est connu au retour du paiement (client_reference_id) ; ensuite on retrouve
-- le membre par son identifiant client Stripe.
create function public.stripe_sync_subscription(
  p_user uuid,
  p_customer text,
  p_subscription text,
  p_status text,
  p_period_end timestamptz,
  p_cancel_at_period_end boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := p_user;
begin
  if v_user is null then
    select user_id into v_user from public.subscriptions where stripe_customer_id = p_customer;
  end if;
  if v_user is null then
    return; -- client inconnu (créé hors de l'appli) : on ignore
  end if;

  insert into public.subscriptions as s
    (user_id, stripe_customer_id, stripe_subscription_id, status, current_period_end, cancel_at_period_end, updated_at)
  values (v_user, p_customer, p_subscription, coalesce(p_status, 'none'), p_period_end, coalesce(p_cancel_at_period_end, false), now())
  on conflict (user_id) do update set
    stripe_customer_id = coalesce(excluded.stripe_customer_id, s.stripe_customer_id),
    stripe_subscription_id = coalesce(excluded.stripe_subscription_id, s.stripe_subscription_id),
    status = coalesce(p_status, s.status),
    current_period_end = coalesce(excluded.current_period_end, s.current_period_end),
    cancel_at_period_end = excluded.cancel_at_period_end,
    updated_at = now();
end;
$$;

revoke all on function public.stripe_customer_of(uuid) from public, anon, authenticated;
revoke all on function public.stripe_sync_subscription(uuid, text, text, text, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.stripe_customer_of(uuid) to service_role;
grant execute on function public.stripe_sync_subscription(uuid, text, text, text, timestamptz, boolean) to service_role;

-- ---------------------------------------------------------------------------
-- Admin : créer une sortie
-- ---------------------------------------------------------------------------

create function public.admin_create_event(p_activity public.activity_type, p_starts_at timestamptz)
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

  insert into public.events (activity, starts_at) values (p_activity, p_starts_at) returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.admin_create_event(public.activity_type, timestamptz) from public, anon;
grant execute on function public.admin_create_event(public.activity_type, timestamptz) to authenticated;

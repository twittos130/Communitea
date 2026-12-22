-- La sortie : groupe de discussion de la table et notifications.
--
-- Groupe : ouvert aux convives d'une table validée de la veille (révélation des prénoms)
-- jusqu'à 2 jours après la sortie. Ensuite, il reste lisible mais on ne peut plus écrire.
--
-- Notifications : la base remplit une boîte d'envoi (notification_outbox) ; la fonction Edge
-- `notifications`, appelée toutes les 5 minutes par pg_cron, les envoie par le service Expo.
-- Les textes restent neutres (« votre sortie ») : rien sur l'activité, la religion,
-- ni le contenu des messages ne s'affiche sur l'écran verrouillé.

-- ---------------------------------------------------------------------------
-- Groupe de la table
-- ---------------------------------------------------------------------------

create table public.table_messages (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.event_tables (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index table_messages_table_idx on public.table_messages (table_id, created_at);

alter table public.table_messages enable row level security;

-- Lecture par les convives d'une table validée, à partir de la veille.
-- (Nécessaire aussi pour recevoir les nouveaux messages en temps réel.)
create policy "les convives lisent le groupe" on public.table_messages
  for select using (
    exists (
      select 1
      from public.event_table_members m
      join public.event_tables t on t.id = m.table_id
      join public.events e on e.id = t.event_id
      where m.table_id = table_messages.table_id
        and m.user_id = auth.uid()
        and t.validated_by_admin
        and e.starts_at - interval '1 day' <= now()
    )
  );

grant select on public.table_messages to authenticated;

-- Temps réel (Supabase Realtime) : publie les nouveaux messages, filtrés par la RLS.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.table_messages;
  end if;
end;
$$;

-- La table du membre pour cette sortie, et si le groupe est ouvert à l'écriture.
create function public.my_table_chat(p_event uuid)
returns table (table_id uuid, readable boolean, writable boolean, starts_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select t.id,
    e.starts_at - interval '1 day' <= now(),
    now() between e.starts_at - interval '1 day' and e.starts_at + interval '2 days',
    e.starts_at
  from public.event_table_members m
  join public.event_tables t on t.id = m.table_id and t.validated_by_admin
  join public.events e on e.id = t.event_id
  where m.user_id = auth.uid() and t.event_id = p_event;
$$;

-- Messages du groupe avec le prénom de l'auteur.
create function public.table_chat_messages(p_event uuid)
returns table (id uuid, first_name text, is_me boolean, body text, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select msg.id, p.first_name, msg.user_id = auth.uid(), msg.body, msg.created_at
  from public.my_table_chat(p_event) c
  join public.table_messages msg on msg.table_id = c.table_id
  join public.profiles p on p.id = msg.user_id
  where c.readable
  order by msg.created_at
  limit 500;
$$;

create function public.send_table_message(p_event uuid, p_body text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_table uuid;
begin
  select table_id into v_table from public.my_table_chat(p_event) where writable;
  if v_table is null then
    raise exception 'groupe fermé' using errcode = '42501';
  end if;
  insert into public.table_messages (table_id, user_id, body) values (v_table, auth.uid(), trim(p_body));
end;
$$;

revoke all on function public.my_table_chat(uuid) from public, anon;
revoke all on function public.table_chat_messages(uuid) from public, anon;
revoke all on function public.send_table_message(uuid, text) from public, anon;
grant execute on function public.my_table_chat(uuid) to authenticated;
grant execute on function public.table_chat_messages(uuid) to authenticated;
grant execute on function public.send_table_message(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------

create table public.push_tokens (
  token text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now()
);

alter table public.push_tokens enable row level security;
create policy "le membre voit ses appareils" on public.push_tokens
  for select using (auth.uid() = user_id);
grant select on public.push_tokens to authenticated;

-- Enregistre l'appareil du membre (un jeton passe au dernier membre connecté sur l'appareil).
create function public.register_push_token(p_token text, p_platform text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.push_tokens (token, user_id, platform)
  values (p_token, auth.uid(), p_platform)
  on conflict (token) do update set user_id = auth.uid(), platform = excluded.platform, updated_at = now();
$$;

create function public.unregister_push_token(p_token text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;

revoke all on function public.register_push_token(text, text) from public, anon;
revoke all on function public.unregister_push_token(text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;

create table public.notification_outbox (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  -- Clé d'unicité par membre et par sorte : évite d'envoyer deux fois la même chose.
  ref text not null,
  title text not null,
  body text not null,
  -- Écran à ouvrir quand on touche la notification (ex. {"url": "/table/…"}).
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (user_id, kind, ref)
);

-- Aucune politique : ni lecture ni écriture depuis l'appli.
alter table public.notification_outbox enable row level security;

create function public.enqueue_notification(p_user uuid, p_kind text, p_ref text, p_title text, p_body text, p_url text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.notification_outbox (user_id, kind, ref, title, body, data)
  values (p_user, p_kind, p_ref, p_title, p_body, jsonb_build_object('url', p_url))
  on conflict (user_id, kind, ref) do nothing;
$$;

revoke all on function public.enqueue_notification(uuid, text, text, text, text, text) from public, anon, authenticated;

-- Table validée par l'admin : chaque convive est prévenu.
create function public.notify_table_validated() returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.validated_by_admin and not old.validated_by_admin then
    perform public.enqueue_notification(m.user_id, 'table-prete', new.event_id::text,
      'Votre table est prête',
      'Cinq personnes vous attendent. Découvrez les premiers indices.',
      '/table/' || new.event_id)
    from public.event_table_members m where m.table_id = new.id;
  end if;
  return new;
end;
$$;

create trigger event_tables_notify_validated
  after update of validated_by_admin on public.event_tables
  for each row execute function public.notify_table_validated();

-- Pas de table possible : le membre est prévenu avec délicatesse.
create function public.notify_unplaced() returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'unplaced' and old.status is distinct from 'unplaced' then
    perform public.enqueue_notification(new.user_id, 'sans-table', new.event_id::text,
      'Pas de table cette fois',
      'Nous n’avons pas pu réunir une table pour votre sortie. Nous en sommes désolés.',
      '/accueil');
  end if;
  return new;
end;
$$;

create trigger bookings_notify_unplaced
  after update of status on public.bookings
  for each row execute function public.notify_unplaced();

-- Nouveau message : les autres convives sont prévenus, au plus une fois par quart d'heure.
create function public.notify_new_message() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event uuid;
  v_author text;
begin
  select event_id into v_event from public.event_tables where id = new.table_id;
  select first_name into v_author from public.profiles where id = new.user_id;
  perform public.enqueue_notification(m.user_id, 'message',
      new.table_id::text || '|' || to_char(date_trunc('hour', new.created_at) + floor(date_part('minute', new.created_at) / 15) * interval '15 minutes', 'YYYY-MM-DD"T"HH24:MI'),
      'Votre groupe',
      v_author || ' a écrit dans le groupe de votre sortie.',
      '/groupe/' || v_event)
  from public.event_table_members m
  where m.table_id = new.table_id and m.user_id <> new.user_id;
  return new;
end;
$$;

create trigger table_messages_notify
  after insert on public.table_messages
  for each row execute function public.notify_new_message();

-- Envie réciproque : la personne qui avait choisi la première est prévenue.
create function public.notify_mutual_see_again() returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.see_again s
    where s.from_user = new.to_user and s.to_user = new.from_user and s.event_id = new.event_id
  ) then
    perform public.enqueue_notification(new.to_user, 'reciproque',
      least(new.from_user, new.to_user)::text || '|' || greatest(new.from_user, new.to_user)::text,
      'C’est réciproque',
      'Quelqu’un de votre table aimerait aussi vous revoir. Découvrez qui dans votre cercle.',
      '/cercle');
  end if;
  return new;
end;
$$;

create trigger see_again_notify_mutual
  after insert on public.see_again
  for each row execute function public.notify_mutual_see_again();

-- Rappels liés à l'heure : révélation la veille, rappel 3 h avant, avis 2 h après.
create function public.enqueue_time_reminders()
returns void
language sql
security definer
set search_path = public
as $$
  select public.enqueue_notification(m.user_id, 'revelation', e.id::text,
    'Les prénoms sont dévoilés',
    'Découvrez avec qui vous sortez demain, et le lieu du rendez-vous.',
    '/table/' || e.id)
  from public.events e
  join public.event_tables t on t.event_id = e.id and t.validated_by_admin
  join public.event_table_members m on m.table_id = t.id
  where e.starts_at - interval '1 day' <= now() and e.starts_at > now() + interval '3 hours';

  select public.enqueue_notification(m.user_id, 'rappel', e.id::text,
    'C’est bientôt l’heure',
    'Votre sortie commence dans moins de 3 heures. Le groupe vous attend.',
    '/groupe/' || e.id)
  from public.events e
  join public.event_tables t on t.event_id = e.id and t.validated_by_admin
  join public.event_table_members m on m.table_id = t.id
  where e.starts_at <= now() + interval '3 hours' and e.starts_at > now();

  select public.enqueue_notification(m.user_id, 'avis', e.id::text,
    'Alors, cette sortie ?',
    'Dites-nous qui vous aimeriez revoir. Votre choix reste secret.',
    '/apres/' || e.id)
  from public.events e
  join public.event_tables t on t.event_id = e.id and t.validated_by_admin
  join public.event_table_members m on m.table_id = t.id
  where e.starts_at <= now() - interval '2 hours' and e.starts_at > now() - interval '1 day'
    and not exists (select 1 from public.outing_feedback f where f.user_id = m.user_id and f.event_id = e.id);
$$;

-- Pour la fonction Edge : prépare les rappels puis renvoie les notifications à envoyer.
create function public.notifications_due(p_limit integer default 500)
returns table (id bigint, tokens text[], title text, body text, data jsonb)
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.enqueue_time_reminders();
  return query
    select o.id,
      coalesce((select array_agg(pt.token) from public.push_tokens pt where pt.user_id = o.user_id), '{}'),
      o.title, o.body, o.data
    from public.notification_outbox o
    where o.sent_at is null and o.created_at > now() - interval '1 day'
    order by o.id
    limit p_limit;
end;
$$;

create function public.mark_notifications_sent(p_ids bigint[], p_dead_tokens text[])
returns void
language sql
security definer
set search_path = public
as $$
  update public.notification_outbox set sent_at = now() where id = any (p_ids);
  delete from public.push_tokens where token = any (coalesce(p_dead_tokens, '{}'));
$$;

revoke all on function public.enqueue_time_reminders() from public, anon, authenticated;
revoke all on function public.notifications_due(integer) from public, anon, authenticated;
revoke all on function public.mark_notifications_sent(bigint[], text[]) from public, anon, authenticated;
grant execute on function public.notifications_due(integer) to service_role;
grant execute on function public.mark_notifications_sent(bigint[], text[]) to service_role;

-- Confiance : vérification du profil par selfie, relue à la main par l'équipe.
--
-- Le membre prend un selfie en faisant un geste tiré au hasard (preuve que c'est une vraie
-- personne, maintenant). L'admin vérifie que la photo correspond au profil (genre, âge),
-- puis valide ou refuse. La photo est supprimée dès la décision : on ne garde que la date
-- de vérification, qui affiche le badge « profil vérifié » aux convives.
-- La photo n'est visible que de l'admin ; elle n'est jamais montrée aux autres membres.

alter table public.profiles add column verified_at timestamptz;

-- Le membre ne peut ni se déclarer vérifié, ni changer sa date d'inscription (1re sortie offerte) :
-- il n'écrit que les colonnes de son profil.
revoke insert, update on public.profiles from authenticated;
grant insert (id, first_name, birth_date, gender, city, origin_country, second_origin_country, languages)
  on public.profiles to authenticated;
grant update (id, first_name, birth_date, gender, city, origin_country, second_origin_country, languages)
  on public.profiles to authenticated;

create table public.verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  photo_path text,
  gesture text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text check (reject_reason in ('photo', 'geste', 'profil')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index verifications_one_pending on public.verifications (user_id) where status = 'pending';

alter table public.verifications enable row level security;
create policy "le membre voit ses vérifications" on public.verifications
  for select using (auth.uid() = user_id);
grant select on public.verifications to authenticated;

-- ---------------------------------------------------------------------------
-- Stockage des selfies : dossier privé par membre, lisible par les seuls admins
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('selfies', 'selfies', false, 5242880, array['image/jpeg', 'image/png', 'image/heic', 'image/webp'])
on conflict (id) do nothing;

create policy "le membre dépose son selfie" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'selfies' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "l'admin voit les selfies" on storage.objects
  for select to authenticated
  using (bucket_id = 'selfies' and public.is_admin());

create policy "l'admin supprime les selfies" on storage.objects
  for delete to authenticated
  using (bucket_id = 'selfies' and public.is_admin());

-- ---------------------------------------------------------------------------
-- Côté membre
-- ---------------------------------------------------------------------------

-- État de la vérification : 'verifie', 'en-attente', 'refuse' (avec raison) ou 'aucune'.
create function public.my_verification()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case
    when p.verified_at is not null then jsonb_build_object('state', 'verifie', 'at', p.verified_at)
    when v.status = 'pending' then jsonb_build_object('state', 'en-attente')
    when v.status = 'rejected' then jsonb_build_object('state', 'refuse', 'reason', v.reject_reason)
    else jsonb_build_object('state', 'aucune')
  end
  from public.profiles p
  left join lateral (
    select status, reject_reason from public.verifications
    where user_id = p.id order by created_at desc limit 1
  ) v on true
  where p.id = auth.uid();
$$;

-- Le selfie est déposé dans selfies/<id du membre>/… ; on enregistre la demande.
create function public.submit_verification(p_path text, p_gesture text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if split_part(p_path, '/', 1) <> auth.uid()::text then
    raise exception 'chemin invalide' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles where id = auth.uid() and verified_at is not null) then
    return;
  end if;
  -- Une nouvelle demande remplace celle en attente.
  update public.verifications set status = 'rejected', reject_reason = 'photo', reviewed_at = now()
  where user_id = auth.uid() and status = 'pending';
  insert into public.verifications (user_id, photo_path, gesture) values (auth.uid(), p_path, p_gesture);
end;
$$;

revoke all on function public.my_verification() from public, anon;
revoke all on function public.submit_verification(text, text) from public, anon;
grant execute on function public.my_verification() to authenticated;
grant execute on function public.submit_verification(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Côté admin
-- ---------------------------------------------------------------------------

create function public.admin_pending_verifications()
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
      'id', v.id,
      'photoPath', v.photo_path,
      'gesture', v.gesture,
      'createdAt', v.created_at,
      'firstName', p.first_name,
      'gender', p.gender,
      'age', date_part('year', age(p.birth_date))::integer
    ) order by v.created_at)
    from public.verifications v
    join public.profiles p on p.id = v.user_id
    where v.status = 'pending'
  ), '[]');
end;
$$;

-- Décision de l'admin. Renvoie le chemin de la photo, que l'appli supprime aussitôt du stockage.
create function public.admin_review_verification(p_id uuid, p_approve boolean, p_reason text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
  v_path text;
begin
  if not public.is_admin() then
    raise exception 'réservé aux admins' using errcode = '42501';
  end if;

  update public.verifications
  set status = case when p_approve then 'approved' else 'rejected' end,
      reject_reason = case when p_approve then null else coalesce(p_reason, 'photo') end,
      reviewed_at = now(),
      photo_path = null
  where id = p_id and status = 'pending'
  returning user_id, (select photo_path from public.verifications where id = p_id) into v_user, v_path;

  if v_user is null then
    return null;
  end if;

  if p_approve then
    update public.profiles set verified_at = now() where id = v_user;
    perform public.enqueue_notification(v_user, 'verification', p_id::text,
      'Profil vérifié', 'Votre badge est actif : vos prochaines tables le verront.', '/verification');
  else
    perform public.enqueue_notification(v_user, 'verification', p_id::text,
      'Vérification à refaire', 'Votre selfie n’a pas pu être validé. Vous pouvez réessayer.', '/verification');
  end if;

  return v_path;
end;
$$;

revoke all on function public.admin_pending_verifications() from public, anon;
revoke all on function public.admin_review_verification(uuid, boolean, text) from public, anon;
grant execute on function public.admin_pending_verifications() to authenticated;
grant execute on function public.admin_review_verification(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Le badge à table
-- ---------------------------------------------------------------------------

drop function public.my_table_companions(uuid);

create function public.my_table_companions(p_event uuid)
returns table (
  seat integer,
  revealed boolean,
  first_name text,
  origin_country char(2),
  age_from integer,
  languages text[],
  verified boolean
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
      p.languages,
      p.verified_at is not null
    from public.event_table_members m
    join public.profiles p on p.id = m.user_id
    where m.table_id = v_table
      and m.user_id <> auth.uid();
end;
$$;

revoke all on function public.my_table_companions(uuid) from public;
grant execute on function public.my_table_companions(uuid) to authenticated;

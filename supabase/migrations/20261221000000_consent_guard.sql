-- Refuse d'enregistrer une donnée sensible sans consentement actif (RGPD art. 9),
-- même si l'appli a un bug : la base est le dernier garde-fou.

create function public.enforce_sensitive_consent() returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.religion_id is not null and not exists (
    select 1 from public.consents c
    where c.user_id = new.user_id and c.kind = 'religion' and c.withdrawn_at is null
  ) then
    raise exception 'consentement religion manquant' using errcode = '42501';
  end if;

  if new.match_queue = 'lgbt' and not exists (
    select 1 from public.consents c
    where c.user_id = new.user_id and c.kind = 'orientation' and c.withdrawn_at is null
  ) then
    raise exception 'consentement orientation manquant' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger sensitive_profiles_consent
  before insert or update on public.sensitive_profiles
  for each row execute function public.enforce_sensitive_consent();

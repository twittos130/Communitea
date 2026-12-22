-- Écran « Votre table » : ce qu'un membre peut voir des autres convives de sa table.
--
-- Les autres membres ne sont pas lisibles directement (RLS de profiles et de
-- event_table_members). Cette fonction ne renvoie que des informations non
-- sensibles, et seulement aux membres placés à cette table :
--   - avant la révélation : une tranche d'âge de 5 ans et les langues parlées ;
--   - à partir de la veille (début - 1 jour) : en plus, le prénom et le pays d'origine.
-- Jamais la religion ni l'orientation, qui restent dans sensitive_profiles.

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
    and t.event_id = p_event;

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

revoke all on function public.my_table_companions(uuid) from public;
grant execute on function public.my_table_companions(uuid) to authenticated;

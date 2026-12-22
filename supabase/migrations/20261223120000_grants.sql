-- Privilèges SQL des rôles de l'API.
--
-- La Row Level Security (migration init) dit QUELLES LIGNES un membre peut voir ou modifier.
-- Mais sans privilège sur la table elle-même, Postgres refuse tout (« permission denied »),
-- avant même d'évaluer les politiques. Les projets Supabase récents n'accordent plus ces
-- privilèges par défaut : on les donne ici, au plus juste, au rôle `authenticated` (membre connecté).
-- Le rôle `anon` (sans session) ne reçoit rien : l'appli n'interroge jamais la base sans session.

grant usage on schema public to authenticated;

-- Référentiels : lecture seule.
grant select on public.religions, public.regions, public.countries to authenticated;

-- Données du membre : lecture et mise à jour de ses propres lignes (les politiques RLS filtrent).
-- Pas de suppression : effacer un compte passe par auth.users, qui supprime en cascade.
grant select, insert, update on public.profiles, public.sensitive_profiles, public.preferences to authenticated;

-- Consentements : donner (insert) et retirer (update de withdrawn_at). Jamais effacés : c'est la trace RGPD.
grant select, insert, update on public.consents to authenticated;
-- Son identifiant est généré par une séquence : l'insert a besoin d'y accéder.
grant usage on sequence public.consents_id_seq to authenticated;

-- Sorties et tables : lecture seule, les placements sont faits par le matching côté serveur.
grant select on public.events, public.venues, public.event_tables, public.event_table_members to authenticated;

-- Réservations et blocages : le membre gère les siens (politique « for all »).
grant select, insert, update, delete on public.bookings, public.blocks to authenticated;

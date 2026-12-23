/**
 * Sorties du membre : prochaine sortie, table, compteurs de l'accueil.
 *
 * Rien de sensible ici : la religion et l'orientation ne sont jamais lues.
 * Les autres convives passent par la fonction serveur `my_table_companions`,
 * qui ne renvoie que des indices avant la révélation de la veille.
 */
import type { ActivityType, LanguageCode } from '@akinza/shared';

import { supabase } from '@/lib/supabase';

const GENERIC_ERROR = 'Une erreur est survenue. Vérifiez votre connexion et réessayez.';

function check(error: { code?: string; message: string } | null): void {
  if (!error) return;
  // En développement seulement : code et message Postgres, jamais `details` (peut contenir la ligne).
  if (__DEV__) console.warn(`[supabase] ${error.code ?? '?'} ${error.message}`);
  throw new Error(GENERIC_ERROR);
}

export type Venue = { name: string; address: string };

export type Outing = {
  bookingId: string;
  eventId: string;
  activity: ActivityType;
  startsAt: Date;
  /** booked : en attente du matching · placed : une table vous est attribuée · unplaced : aucune table possible. */
  status: 'booked' | 'placed' | 'unplaced';
  /** Lisible seulement à partir de la veille (règle de la base). */
  venue: Venue | null;
};

type BookingRow = {
  id: string;
  status: 'booked' | 'placed' | 'unplaced';
  event: { id: string; activity: ActivityType; starts_at: string; venue_id: string | null } | null;
};

/** Prochaine sortie réservée, confirmée ou sans table, ou null s'il n'y en a pas. */
export async function getNextOuting(userId: string): Promise<Outing | null> {
  const { data, error } = await supabase
    .from('bookings')
    .select('id, status, event:events(id, activity, starts_at, venue_id)')
    .eq('user_id', userId)
    .in('status', ['booked', 'placed', 'unplaced'])
    .returns<BookingRow[]>();
  check(error);

  const now = Date.now();
  const next = (data ?? [])
    .filter((b) => b.event && new Date(b.event.starts_at).getTime() > now - 3 * 3600_000)
    .sort((a, b) => new Date(a.event!.starts_at).getTime() - new Date(b.event!.starts_at).getTime())[0];
  if (!next?.event) return null;

  let venue: Venue | null = null;
  if (next.event.venue_id) {
    const { data: v } = await supabase.from('venues').select('name, address').eq('id', next.event.venue_id).maybeSingle();
    venue = v ?? null;
  }

  return {
    bookingId: next.id,
    eventId: next.event.id,
    activity: next.event.activity,
    startsAt: new Date(next.event.starts_at),
    status: next.status,
    venue,
  };
}

export type Companion = {
  seat: number;
  revealed: boolean;
  firstName: string | null;
  originCountry: string | null;
  ageFrom: number;
  languages: LanguageCode[];
  /** Profil vérifié par selfie : badge à côté de la place. */
  verified: boolean;
};

/** Les autres convives de la table du membre pour cette sortie (vide tant que le matching n'est pas fait). */
export async function getTableCompanions(eventId: string): Promise<Companion[]> {
  const { data, error } = await supabase.rpc('my_table_companions', { p_event: eventId });
  check(error);
  return ((data ?? []) as {
    seat: number;
    revealed: boolean;
    first_name: string | null;
    origin_country: string | null;
    age_from: number;
    languages: LanguageCode[];
    verified?: boolean;
  }[]).map((r) => ({
    seat: r.seat,
    revealed: r.revealed,
    firstName: r.first_name,
    originCountry: r.origin_country,
    ageFrom: r.age_from,
    languages: r.languages,
    verified: r.verified ?? false,
  }));
}

export type HomeSummary = {
  /** Faux si le profil n'existe pas (inscription inachevée ou profil supprimé). */
  profileExists: boolean;
  firstName: string;
  languages: LanguageCode[];
  /** Personnes rencontrées : 5 par sortie passée où le membre avait une table (approximation v1). */
  peopleMet: number;
  /** La 1re sortie est offerte pendant le premier mois, si elle n'a pas encore servi. */
  freeTrialAvailable: boolean;
  /** Activités qui ont au moins une sortie ouverte dans les 7 prochains jours. */
  openActivities: ActivityType[];
};

export async function getHomeSummary(userId: string): Promise<HomeSummary> {
  const in7days = new Date(Date.now() + 7 * 24 * 3600_000).toISOString();
  const [profile, attended, trial, events] = await Promise.all([
    supabase.from('profiles').select('first_name, languages, created_at').eq('id', userId).maybeSingle(),
    supabase
      .from('bookings')
      .select('id, event:events!inner(starts_at)', { count: 'exact', head: true })
      .eq('user_id', userId)
      .in('status', ['placed', 'attended'])
      .lt('event.starts_at', new Date().toISOString()),
    supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('is_free_trial', true).neq('status', 'cancelled'),
    supabase.from('events').select('activity').eq('status', 'open').gt('starts_at', new Date().toISOString()).lt('starts_at', in7days),
  ]);
  check(profile.error ?? attended.error ?? trial.error ?? events.error);

  const createdAt = profile.data ? new Date(profile.data.created_at).getTime() : Date.now();
  const firstMonth = Date.now() - createdAt < 30 * 24 * 3600_000;

  return {
    profileExists: profile.data !== null,
    firstName: profile.data?.first_name ?? '',
    languages: (profile.data?.languages ?? ['fr']) as LanguageCode[],
    peopleMet: (attended.count ?? 0) * 5,
    freeTrialAvailable: firstMonth && (trial.count ?? 0) === 0,
    openActivities: [...new Set((events.data ?? []).map((e) => e.activity as ActivityType))],
  };
}

/** Le membre a-t-il terminé au moins la première étape de l'inscription ? */
export async function hasProfile(userId: string): Promise<boolean> {
  const { data, error } = await supabase.from('profiles').select('id').eq('id', userId).maybeSingle();
  check(error);
  return data !== null;
}

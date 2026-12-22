/**
 * Après la sortie : qui revoir, signaler, et le cercle (envies réciproques).
 *
 * Les choix sont secrets : la base ne révèle que les envies réciproques.
 */
import type { ActivityType } from '@akinza/shared';

import { supabase } from '@/lib/supabase';

const GENERIC_ERROR = 'Une erreur est survenue. Vérifiez votre connexion et réessayez.';

function check(error: { code?: string; message: string } | null): void {
  if (!error) return;
  if (__DEV__) console.warn(`[supabase] ${error.code ?? '?'} ${error.message}`);
  throw new Error(GENERIC_ERROR);
}

export type PastCompanion = { userId: string; firstName: string; originCountry: string | null; wantsToSeeAgain: boolean };

export async function getPastCompanions(eventId: string): Promise<PastCompanion[]> {
  const { data, error } = await supabase.rpc('my_past_companions', { p_event: eventId });
  check(error);
  return ((data ?? []) as { user_id: string; first_name: string; origin_country: string | null; wants_to_see_again: boolean }[]).map(
    (r) => ({ userId: r.user_id, firstName: r.first_name, originCountry: r.origin_country, wantsToSeeAgain: r.wants_to_see_again }),
  );
}

export type PendingFeedback = { eventId: string; activity: ActivityType; startsAt: Date };

/** La dernière sortie (moins de 7 jours) sur laquelle le membre n'a pas encore donné son avis. */
export async function getPendingFeedback(): Promise<PendingFeedback | null> {
  const { data, error } = await supabase.rpc('my_pending_feedback');
  check(error);
  const row = (data as { event_id: string; activity: ActivityType; starts_at: string }[] | null)?.[0];
  return row ? { eventId: row.event_id, activity: row.activity, startsAt: new Date(row.starts_at) } : null;
}

/** Enregistre les envies ; renvoie les prénoms des personnes qui ont fait le même choix. */
export async function submitFeedback(eventId: string, seeAgain: string[]): Promise<string[]> {
  const { data, error } = await supabase.rpc('submit_outing_feedback', { p_event: eventId, p_see_again: seeAgain });
  check(error);
  return (data ?? []) as string[];
}

export type ReportReason = 'comportement' | 'propos' | 'absence' | 'faux-profil' | 'autre';

export const REPORT_REASONS: Record<ReportReason, string> = {
  comportement: 'Comportement déplacé',
  propos: 'Propos blessants',
  absence: 'Absent sans prévenir',
  'faux-profil': 'Faux profil',
  autre: 'Autre raison',
};

export async function reportMember(eventId: string, userId: string, reason: ReportReason, details: string): Promise<void> {
  const { error } = await supabase.rpc('report_member', { p_event: eventId, p_user: userId, p_reason: reason, p_details: details });
  check(error);
}

export type CircleMember = { firstName: string; originCountry: string | null; metAt: Date; activity: ActivityType };

export async function getCircle(): Promise<CircleMember[]> {
  const { data, error } = await supabase.rpc('my_circle');
  check(error);
  return ((data ?? []) as { first_name: string; origin_country: string | null; met_at: string; activity: ActivityType }[])
    .map((r) => ({ firstName: r.first_name, originCountry: r.origin_country, metAt: new Date(r.met_at), activity: r.activity }))
    .sort((a, b) => b.metAt.getTime() - a.metAt.getTime());
}

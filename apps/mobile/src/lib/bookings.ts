/**
 * Réservation des sorties et abonnement.
 *
 * Les règles (48 h avant, 1re sortie offerte, abonnement actif) sont appliquées par la base
 * (book_event, cancel_booking) : l'appli ne fait qu'afficher et relayer.
 * Le paiement passe par la fonction Edge `stripe`, qui ouvre une page Stripe Checkout.
 */
import { BOOKING_CLOSES_HOURS, type ActivityType } from '@akinza/shared';
import * as WebBrowser from 'expo-web-browser';

import { supabase } from '@/lib/supabase';

const GENERIC_ERROR = 'Une erreur est survenue. Vérifiez votre connexion et réessayez.';

function check(error: { code?: string; message: string } | null): void {
  if (!error) return;
  if (__DEV__) console.warn(`[supabase] ${error.code ?? '?'} ${error.message}`);
  throw new Error(GENERIC_ERROR);
}

export type OpenEvent = {
  id: string;
  activity: ActivityType;
  startsAt: Date;
  /** Le membre a déjà réservé cette sortie. */
  booked: boolean;
  /** Réservée avec la 1re sortie offerte. */
  freeTrial: boolean;
};

/** Sorties ouvertes à la réservation dans les 5 prochaines semaines. */
export async function getOpenEvents(userId: string): Promise<OpenEvent[]> {
  const from = new Date(Date.now() + BOOKING_CLOSES_HOURS * 3600_000).toISOString();
  const to = new Date(Date.now() + 35 * 24 * 3600_000).toISOString();
  const [events, bookings] = await Promise.all([
    supabase
      .from('events')
      .select('id, activity, starts_at')
      .eq('status', 'open')
      .gt('starts_at', from)
      .lt('starts_at', to)
      .order('starts_at'),
    supabase.from('bookings').select('event_id, is_free_trial').eq('user_id', userId).eq('status', 'booked'),
  ]);
  check(events.error ?? bookings.error);

  const mine = new Map((bookings.data ?? []).map((b) => [b.event_id as string, b.is_free_trial as boolean]));
  return (events.data ?? []).map((e) => ({
    id: e.id,
    activity: e.activity as ActivityType,
    startsAt: new Date(e.starts_at),
    booked: mine.has(e.id),
    freeTrial: mine.get(e.id) ?? false,
  }));
}

/** offert : la 1re sortie est encore disponible · abonne · aucun : il faut s'abonner. */
export type BookingRights = 'offert' | 'abonne' | 'aucun';

export async function getBookingRights(): Promise<BookingRights> {
  const { data, error } = await supabase.rpc('my_booking_rights');
  check(error);
  return data as BookingRights;
}

export type BookResult = { ok: true; freeTrial: boolean } | { ok: false; reason: 'ferme' | 'profil' | 'abonnement' | 'suspendu' };

export async function bookEvent(eventId: string): Promise<BookResult> {
  const { data, error } = await supabase.rpc('book_event', { p_event: eventId });
  check(error);
  return data as BookResult;
}

export async function cancelBooking(eventId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('cancel_booking', { p_event: eventId });
  check(error);
  return (data as { ok: boolean }).ok;
}

export const BOOKING_REFUSED: Record<'ferme' | 'profil' | 'abonnement' | 'suspendu', string> = {
  ferme: 'Les réservations sont closes pour cette sortie.',
  profil: 'Votre profil n’est pas complet : terminez votre inscription pour réserver.',
  abonnement: 'Votre sortie offerte a déjà été utilisée. Abonnez-vous pour réserver.',
  suspendu: 'Votre compte est suspendu : vous ne pouvez pas réserver pour le moment. Écrivez-nous pour en savoir plus.',
};

export type Subscription = {
  status: string;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
};

export async function getSubscription(userId: string): Promise<Subscription | null> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('status, current_period_end, cancel_at_period_end')
    .eq('user_id', userId)
    .maybeSingle();
  check(error);
  if (!data) return null;
  return {
    status: data.status,
    currentPeriodEnd: data.current_period_end ? new Date(data.current_period_end) : null,
    cancelAtPeriodEnd: data.cancel_at_period_end,
  };
}

const PAYMENT_ERROR = 'Le paiement est momentanément indisponible. Réessayez dans quelques minutes.';

async function openStripe(route: 'checkout' | 'portal'): Promise<void> {
  const { data, error } = await supabase.functions.invoke<{ url?: string }>(`stripe/${route}`, { method: 'POST' });
  if (error || !data?.url) {
    if (__DEV__ && error) console.warn(`[stripe] ${error.message}`);
    throw new Error(PAYMENT_ERROR);
  }
  await WebBrowser.openBrowserAsync(data.url);
}

/** Ouvre la page de paiement Stripe (carte, Apple Pay, Google Pay). */
export const openCheckout = () => openStripe('checkout');

/** Ouvre l'espace Stripe où le membre change de carte ou résilie. */
export const openPortal = () => openStripe('portal');

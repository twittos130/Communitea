/**
 * Gestion admin : sorties, lieux et membres.
 *
 * Les fonctions serveur vérifient elles-mêmes que l'appelant est admin (table `admins`), et les lieux
 * sont protégés par la RLS. Rien ici ne renvoie la religion ni l'orientation d'un membre.
 */
import type { ActivityType, Gender, VenueOption } from '@akinza/shared';

import { supabase } from '@/lib/supabase';

const GENERIC_ERROR = 'Une erreur est survenue. Vérifiez votre connexion et réessayez.';

function check(error: { code?: string; message: string } | null): void {
  if (!error) return;
  if (__DEV__) console.warn(`[supabase] ${error.code ?? '?'} ${error.message}`);
  throw new Error(GENERIC_ERROR);
}

// ---------------------------------------------------------------------------
// Sorties
// ---------------------------------------------------------------------------

export type EventStatus = 'open' | 'matching' | 'confirmed' | 'done' | 'cancelled';

export type AdminEvent = {
  id: string;
  activity: ActivityType;
  startsAt: string;
  status: EventStatus;
  venueId: string | null;
  venueName: string | null;
  bookings: number;
};

export const EVENT_STATUS: Record<EventStatus, string> = {
  open: 'Réservations ouvertes',
  matching: 'Tables en préparation',
  confirmed: 'Tables validées',
  done: 'Terminée',
  cancelled: 'Annulée',
};

export type EventRefusal = 'terminee' | 'date' | 'activite';

export const EVENT_REFUSED: Record<EventRefusal, string> = {
  terminee: 'Cette sortie est passée ou annulée : elle ne peut plus être modifiée.',
  date: 'La date ne peut plus changer : elle doit rester à plus de 48 h, et le matching ne doit pas avoir commencé.',
  activite: 'Des membres ont déjà réservé : l’activité ne peut plus changer.',
};

export async function listEvents(): Promise<AdminEvent[]> {
  const { data, error } = await supabase.rpc('admin_list_events');
  check(error);
  return (data ?? []) as AdminEvent[];
}

export async function createEvent(activity: ActivityType, startsAt: Date, venueId: string | null): Promise<void> {
  const { error } = await supabase.rpc('admin_create_event', {
    p_activity: activity,
    p_starts_at: startsAt.toISOString(),
    p_venue: venueId,
  });
  check(error);
}

export async function updateEvent(
  id: string,
  input: { activity: ActivityType; startsAt: Date; venueId: string | null },
): Promise<{ ok: true } | { ok: false; reason: EventRefusal }> {
  const { data, error } = await supabase.rpc('admin_update_event', {
    p_event: id,
    p_activity: input.activity,
    p_starts_at: input.startsAt.toISOString(),
    p_venue: input.venueId,
  });
  check(error);
  return data as { ok: true } | { ok: false; reason: EventRefusal };
}

/** Supprime la sortie si personne n'a réservé, sinon l'annule et prévient les inscrits. */
export async function cancelEvent(id: string): Promise<{ ok: true; deleted: boolean } | { ok: false; reason: EventRefusal }> {
  const { data, error } = await supabase.rpc('admin_cancel_event', { p_event: id });
  check(error);
  return data as { ok: true; deleted: boolean } | { ok: false; reason: EventRefusal };
}

// ---------------------------------------------------------------------------
// Lieux
// ---------------------------------------------------------------------------

export type Venue = { id: string; name: string; address: string; kind: ActivityType; options: VenueOption[] };

export type VenueInput = Omit<Venue, 'id'>;

export async function listVenues(): Promise<Venue[]> {
  const { data, error } = await supabase.from('venues').select('id, name, address, kind, options').order('name');
  check(error);
  return (data ?? []) as Venue[];
}

export async function saveVenue(id: string | null, input: VenueInput): Promise<void> {
  const { error } = id
    ? await supabase.from('venues').update(input).eq('id', id)
    : await supabase.from('venues').insert(input);
  check(error);
}

/** Refusé tant qu'une sortie utilise ce lieu. */
export async function deleteVenue(id: string): Promise<{ ok: boolean }> {
  const { error } = await supabase.from('venues').delete().eq('id', id);
  if (error?.code === '23503') return { ok: false };
  check(error);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Membres
// ---------------------------------------------------------------------------

export type AdminMember = {
  id: string;
  firstName: string;
  age: number;
  gender: Gender;
  originCountry: string | null;
  createdAt: string;
  verified: boolean;
  suspended: boolean;
  admin: boolean;
  subscribed: boolean;
  outings: number;
  reports: number;
};

export async function listMembers(search: string): Promise<AdminMember[]> {
  const { data, error } = await supabase.rpc('admin_list_members', { p_search: search.trim() || null });
  check(error);
  return (data ?? []) as AdminMember[];
}

/** La suspension libère aussi les réservations à venir du membre. */
export async function setSuspended(userId: string, suspended: boolean): Promise<void> {
  const { error } = await supabase.rpc('admin_set_suspended', { p_user: userId, p_suspended: suspended });
  check(error);
}

export type DeleteRefusal = 'admin' | 'abonnement';

export const MEMBER_DELETE_REFUSED: Record<DeleteRefusal, string> = {
  admin: 'Un compte admin ne peut pas être supprimé depuis l’appli.',
  abonnement: 'Ce membre a un abonnement actif : résiliez-le d’abord dans Stripe.',
};

/** Supprime le membre et toutes ses données, puis ses éventuels selfies en attente. */
export async function deleteMember(userId: string): Promise<{ ok: true } | { ok: false; reason: DeleteRefusal }> {
  const { data, error } = await supabase.rpc('admin_delete_member', { p_user: userId });
  check(error);
  const result = data as { ok: true; photoPaths: string[] } | { ok: false; reason: DeleteRefusal };
  if (result.ok && result.photoPaths.length > 0) {
    await supabase.storage.from('selfies').remove(result.photoPaths);
  }
  return result.ok ? { ok: true } : result;
}

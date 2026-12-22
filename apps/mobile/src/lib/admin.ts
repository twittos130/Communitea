/**
 * Espace admin : relecture et validation des tables proposées par le matching automatique.
 *
 * Les fonctions serveur vérifient elles-mêmes que l'appelant est admin (table `admins`).
 * Elles ne renvoient jamais la religion ni l'orientation : seulement prénom, âge, genre, pays.
 */
import type { ActivityType, Gender } from '@akinza/shared';

import { supabase } from '@/lib/supabase';

const GENERIC_ERROR = 'Une erreur est survenue. Vérifiez votre connexion et réessayez.';

export type ReviewMember = { firstName: string; gender: Gender; age: number; originCountry: string | null };

export type ReviewTable = { id: string; score: number; warnings: string[]; members: ReviewMember[] };

export type UnplacedReason = 'pool-too-small' | 'no-compatible-table' | 'profil-incomplet';

export type ReviewEvent = {
  eventId: string;
  activity: ActivityType;
  startsAt: string;
  hasVenue: boolean;
  tables: ReviewTable[];
  unplaced: { firstName: string; reason: UnplacedReason }[];
};

export const UNPLACED_LABEL: Record<UnplacedReason, string> = {
  'pool-too-small': 'pas assez de monde dans son groupe',
  'no-compatible-table': 'aucune table compatible',
  'profil-incomplet': 'profil incomplet',
};

export async function isAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_admin');
  if (error) return false;
  return data === true;
}

export async function getMatchingReview(): Promise<ReviewEvent[]> {
  const { data, error } = await supabase.rpc('admin_matching_review');
  if (error) throw new Error(GENERIC_ERROR);
  return (data ?? []) as ReviewEvent[];
}

export async function confirmEvent(eventId: string): Promise<void> {
  const { error } = await supabase.rpc('admin_confirm_event', { p_event: eventId });
  if (error) throw new Error(GENERIC_ERROR);
}

export async function rerunMatching(eventId: string): Promise<void> {
  const { error } = await supabase.rpc('admin_rerun_matching', { p_event: eventId });
  if (error) throw new Error(GENERIC_ERROR);
}

/** Crée une sortie ouverte à la réservation (au moins 48 h à l'avance). */
export async function createEvent(activity: ActivityType, startsAt: Date): Promise<void> {
  const { error } = await supabase.rpc('admin_create_event', { p_activity: activity, p_starts_at: startsAt.toISOString() });
  if (error) {
    if (__DEV__) console.warn(`[supabase] ${error.code ?? '?'} ${error.message}`);
    throw new Error(GENERIC_ERROR);
  }
}

export type AdminReport = {
  id: string;
  createdAt: string;
  reason: 'comportement' | 'propos' | 'absence' | 'faux-profil' | 'autre';
  details: string | null;
  reporter: string;
  reported: string;
  /** Nombre total de signalements reçus par la personne signalée. */
  reportedCount: number;
};

export async function getReports(): Promise<AdminReport[]> {
  const { data, error } = await supabase.rpc('admin_reports');
  if (error) throw new Error(GENERIC_ERROR);
  return (data ?? []) as AdminReport[];
}

export async function handleReport(id: string): Promise<void> {
  const { error } = await supabase.rpc('admin_handle_report', { p_report: id });
  if (error) throw new Error(GENERIC_ERROR);
}

export type PendingVerification = {
  id: string;
  photoPath: string;
  gesture: string;
  createdAt: string;
  firstName: string;
  gender: Gender;
  age: number;
};

/** Demandes en attente, avec un lien temporaire (5 minutes) vers chaque selfie. */
export async function getPendingVerifications(): Promise<(PendingVerification & { photoUrl: string | null })[]> {
  const { data, error } = await supabase.rpc('admin_pending_verifications');
  if (error) throw new Error(GENERIC_ERROR);
  const pending = (data ?? []) as PendingVerification[];
  return Promise.all(
    pending.map(async (v) => {
      const { data: signed } = await supabase.storage.from('selfies').createSignedUrl(v.photoPath, 300);
      return { ...v, photoUrl: signed?.signedUrl ?? null };
    }),
  );
}

/** Valide ou refuse, puis supprime aussitôt la photo du stockage. */
export async function reviewVerification(id: string, approve: boolean, reason: 'photo' | 'geste' | 'profil' | null): Promise<void> {
  const { data: path, error } = await supabase.rpc('admin_review_verification', {
    p_id: id,
    p_approve: approve,
    p_reason: reason,
  });
  if (error) throw new Error(GENERIC_ERROR);
  if (typeof path === 'string' && path) {
    const { error: removeError } = await supabase.storage.from('selfies').remove([path]);
    if (removeError) throw new Error('Décision enregistrée, mais la photo n’a pas pu être supprimée. Réessayez.');
  }
}

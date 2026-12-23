/**
 * Profil du membre connecté : lecture, modification du prénom, retrait d'un consentement,
 * suppression du compte. Seul le membre lui-même lit ses données sensibles.
 */
import type { ActivityType, Gender, LanguageCode, Queue, RegionId } from '@akinza/shared';

import type { ConsentKind } from '@/lib/onboarding';
import { supabase } from '@/lib/supabase';

const GENERIC_ERROR = 'Une erreur est survenue. Vérifiez votre connexion et réessayez.';

function check(error: { code?: string; message: string } | null): void {
  if (!error) return;
  if (__DEV__) console.warn(`[supabase] ${error.code ?? '?'} ${error.message}`);
  throw new Error(GENERIC_ERROR);
}

export type MyProfile = {
  firstName: string;
  birthDate: string;
  gender: Gender;
  city: string;
  originCountry: string | null;
  secondOriginCountry: string | null;
  languages: LanguageCode[];
  verified: boolean;
  suspended: boolean;
  religionId: string | null;
  queue: Queue;
  wantedReligionRoot: string | null;
  wantedRegionId: RegionId | null;
  activities: ActivityType[];
  consents: ConsentKind[];
  subscribed: boolean;
};

/** null tant que l'inscription n'a pas créé le profil. */
export async function getMyProfile(): Promise<MyProfile | null> {
  const { data, error } = await supabase.rpc('my_profile');
  check(error);
  return (data ?? null) as MyProfile | null;
}

export async function updateFirstName(userId: string, firstName: string): Promise<void> {
  const { error } = await supabase.from('profiles').update({ first_name: firstName.trim() }).eq('id', userId);
  check(error);
}

/** Retire le consentement et efface aussitôt la donnée qu'il couvrait (religion, ou file LGBT+). */
export async function withdrawConsent(kind: 'religion' | 'orientation'): Promise<void> {
  const { error } = await supabase.rpc('withdraw_consent', { p_kind: kind });
  check(error);
}

/**
 * Supprime le compte et toutes ses données. Les selfies du membre sont effacés d'abord,
 * tant que la session est encore valable. Refusé si un abonnement est actif.
 */
export async function deleteMyAccount(userId: string): Promise<{ ok: true } | { ok: false; reason: 'abonnement' }> {
  const { data: files } = await supabase.storage.from('selfies').list(userId);
  if (files && files.length > 0) {
    await supabase.storage.from('selfies').remove(files.map((f) => `${userId}/${f.name}`));
  }
  const { data, error } = await supabase.rpc('delete_my_account');
  check(error);
  const result = data as { ok: true } | { ok: false; reason: 'abonnement' };
  if (result.ok) await supabase.auth.signOut();
  return result;
}

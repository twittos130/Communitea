/**
 * Enregistrement des étapes d'inscription dans Supabase.
 *
 * Les données sensibles (religion, orientation) vont uniquement dans
 * `sensitive_profiles`, et seulement si le consentement correspondant
 * a été donné (table `consents`).
 */
import type { ActivityType, Gender, LanguageCode, Queue, RegionId } from '@akinza/shared';

import { supabase } from '@/lib/supabase';

export type ConsentKind = 'religion' | 'orientation' | 'cgu';

/** Message affiché à l'utilisateur, sans détail technique ni donnée sensible. */
const GENERIC_ERROR = "Une erreur est survenue. Vérifiez votre connexion et réessayez.";

function check(error: { code?: string; message: string } | null): void {
  if (!error) return;
  // En développement seulement : le code et le message Postgres (jamais `details`, qui peut
  // contenir la ligne en cours, donc des données sensibles).
  if (__DEV__) console.warn(`[supabase] ${error.code ?? '?'} ${error.message}`);
  throw new Error(GENERIC_ERROR);
}

export async function saveIdentity(userId: string, input: { firstName: string; birthDate: string; gender: Gender }) {
  const { error } = await supabase.from('profiles').upsert({
    id: userId,
    first_name: input.firstName,
    birth_date: input.birthDate,
    gender: input.gender,
  });
  check(error);
}

export async function saveConsents(userId: string, granted: ConsentKind[]) {
  if (granted.length === 0) return;
  const { error } = await supabase.from('consents').insert(granted.map((kind) => ({ user_id: userId, kind })));
  check(error);
}

export async function hasConsent(userId: string, kind: ConsentKind): Promise<boolean> {
  const { data, error } = await supabase
    .from('consents')
    .select('id')
    .eq('user_id', userId)
    .eq('kind', kind)
    .is('withdrawn_at', null)
    .limit(1);
  check(error);
  return (data?.length ?? 0) > 0;
}

export async function saveOrigin(
  userId: string,
  input: { originCountry: string; secondOriginCountry: string | null; languages: LanguageCode[] },
) {
  const { error } = await supabase
    .from('profiles')
    .update({
      origin_country: input.originCountry,
      second_origin_country: input.secondOriginCountry,
      languages: input.languages,
    })
    .eq('id', userId);
  check(error);
}

export async function saveReligion(userId: string, religionId: string | null) {
  const { error } = await supabase
    .from('sensitive_profiles')
    .upsert({ user_id: userId, religion_id: religionId, updated_at: new Date().toISOString() });
  check(error);
}

export async function saveQueue(userId: string, queue: Queue) {
  const { error } = await supabase
    .from('sensitive_profiles')
    .upsert({ user_id: userId, match_queue: queue, updated_at: new Date().toISOString() });
  check(error);
}

export async function savePreferences(
  userId: string,
  input: { wantedReligionRoot: string | null; wantedRegionId: RegionId | null; activities: ActivityType[] },
) {
  const { error } = await supabase.from('preferences').upsert({
    user_id: userId,
    wanted_religion_root: input.wantedReligionRoot,
    wanted_region_id: input.wantedRegionId,
    activities: input.activities,
    updated_at: new Date().toISOString(),
  });
  check(error);
}

/** Religion déjà enregistrée (pour pré-remplir les préférences). */
export async function getReligionId(userId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('sensitive_profiles')
    .select('religion_id')
    .eq('user_id', userId)
    .maybeSingle();
  check(error);
  return data?.religion_id ?? null;
}

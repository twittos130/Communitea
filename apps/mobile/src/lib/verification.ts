/**
 * Vérification du profil par selfie, relue par l'équipe.
 *
 * Le selfie va dans un dossier privé (stockage `selfies`), lisible des seuls admins,
 * et il est supprimé dès la décision. Seul le badge « profil vérifié » reste.
 */
import { supabase } from '@/lib/supabase';

const GENERIC_ERROR = 'Une erreur est survenue. Vérifiez votre connexion et réessayez.';

function check(error: { code?: string; message: string } | null): void {
  if (!error) return;
  if (__DEV__) console.warn(`[supabase] ${error.code ?? '?'} ${error.message}`);
  throw new Error(GENERIC_ERROR);
}

/** Geste demandé au hasard : il prouve que la photo est prise maintenant, par une vraie personne. */
export const GESTURES: Record<string, string> = {
  pouce: 'Levez le pouce',
  oreille: 'Touchez votre oreille gauche',
  trois: 'Montrez trois doigts',
  menton: 'Posez la main sous votre menton',
  salut: 'Faites un signe de la main',
};

export function randomGesture(): string {
  const keys = Object.keys(GESTURES);
  return keys[Math.floor(Math.random() * keys.length)]!;
}

export type VerificationState =
  | { state: 'verifie'; at: string }
  | { state: 'en-attente' }
  | { state: 'refuse'; reason: 'photo' | 'geste' | 'profil' | null }
  | { state: 'aucune' };

export const REJECT_REASONS: Record<'photo' | 'geste' | 'profil', string> = {
  photo: 'La photo était floue ou votre visage n’était pas bien visible.',
  geste: 'Le geste demandé n’apparaissait pas sur la photo.',
  profil: 'La photo ne correspondait pas aux informations du profil.',
};

export async function getVerification(): Promise<VerificationState> {
  const { data, error } = await supabase.rpc('my_verification');
  check(error);
  return (data ?? { state: 'aucune' }) as VerificationState;
}

/** Envoie le selfie (fichier local) et crée la demande. */
export async function submitSelfie(userId: string, uri: string, mimeType: string | undefined, gesture: string): Promise<void> {
  const type = mimeType ?? 'image/jpeg';
  const ext = type.split('/')[1] ?? 'jpg';
  const path = `${userId}/${Date.now()}.${ext}`;
  const body = await (await fetch(uri)).arrayBuffer();

  const { error: uploadError } = await supabase.storage.from('selfies').upload(path, body, { contentType: type });
  check(uploadError);
  const { error } = await supabase.rpc('submit_verification', { p_path: path, p_gesture: gesture });
  check(error);
}

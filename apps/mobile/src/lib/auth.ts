/**
 * Inscription, connexion et déconnexion par e-mail et mot de passe.
 * Les messages renvoyés sont pour l'utilisateur : jamais de détail technique.
 */
import { unregisterForPush } from '@/lib/notifications';
import { supabase } from '@/lib/supabase';

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PASSWORD_MIN_LENGTH = 8;

const normalize = (email: string) => email.trim().toLowerCase();

/** Crée le compte. `needsConfirmation` : Supabase attend que l'adresse soit confirmée par e-mail. */
export async function signUp(email: string, password: string): Promise<{ needsConfirmation: boolean }> {
  const { data, error } = await supabase.auth.signUp({ email: normalize(email), password });
  if (error) {
    if (error.code === 'user_already_exists') throw new Error('Un compte existe déjà avec cette adresse : connectez-vous.');
    if (error.code === 'weak_password') throw new Error(`Choisissez un mot de passe d’au moins ${PASSWORD_MIN_LENGTH} caractères.`);
    if (error.code === 'over_email_send_rate_limit') throw new Error('Trop de tentatives : réessayez dans quelques minutes.');
    throw new Error('Impossible de créer le compte pour le moment. Réessayez dans quelques minutes.');
  }
  // Avec la confirmation par e-mail activée, une adresse déjà inscrite renvoie un compte sans identité.
  if (data.user && data.user.identities?.length === 0) {
    throw new Error('Un compte existe déjà avec cette adresse : connectez-vous.');
  }
  return { needsConfirmation: !data.session };
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email: normalize(email), password });
  if (!error) return;
  if (error.code === 'invalid_credentials') throw new Error('Adresse ou mot de passe incorrect.');
  if (error.code === 'email_not_confirmed') {
    throw new Error('Votre adresse n’est pas encore confirmée : ouvrez le lien reçu par e-mail.');
  }
  throw new Error('Connexion impossible pour le moment. Réessayez dans quelques minutes.');
}

/** Détache l'appareil des notifications, puis ferme la session (et ce qu'elle mémorise sur l'appareil). */
export async function signOut(): Promise<void> {
  await unregisterForPush();
  const { error } = await supabase.auth.signOut();
  // En cas d'échec réseau, on ferme quand même la session sur cet appareil.
  if (error) await supabase.auth.signOut({ scope: 'local' });
}

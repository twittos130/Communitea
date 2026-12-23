/**
 * Mémorise sur l'appareil que le membre connecté a déjà un profil, pour ouvrir l'accueil
 * tout de suite au lancement sans attendre la réponse du serveur.
 * Un simple oui/non : rien du profil n'est gardé ici.
 */
import 'expo-sqlite/localStorage/install';

const STORAGE_KEY = 'akinza.profil-existant';

export function isKnownMember(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function rememberMember(): void {
  try {
    localStorage.setItem(STORAGE_KEY, '1');
  } catch {
    // Sans stockage, l'appli vérifiera le profil au prochain lancement.
  }
}

export function forgetMember(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Rien à oublier sans stockage.
  }
}

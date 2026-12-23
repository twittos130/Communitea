import { useLocalSearchParams } from 'expo-router';

/**
 * Les écrans d'inscription servent aussi à modifier son profil : ouverts avec `?modifier=1`
 * depuis « Mon profil », ils se pré-remplissent et reviennent au profil après l'enregistrement.
 */
export function useEditMode(): boolean {
  const { modifier } = useLocalSearchParams<{ modifier?: string }>();
  return modifier === '1';
}

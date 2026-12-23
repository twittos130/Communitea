import { Colors } from '@/constants/theme';
import { useAppearance } from '@/providers/appearance';

/** Rôles sémantiques (texte, fond…) du mode en cours, pour les composants `Themed*`. */
export function useTheme() {
  return Colors[useAppearance().scheme];
}

import { Palettes } from '@/constants/theme';
import { useAppearance } from '@/providers/appearance';

/** La palette du mode en cours, pour les couleurs passées en props ou en style inline. */
export function usePalette() {
  return Palettes[useAppearance().scheme];
}

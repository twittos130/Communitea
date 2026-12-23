import { Palettes, type ColorScheme, type PaletteCouleurs } from '@/constants/theme';
import { useAppearance } from '@/providers/appearance';

type StyleFactory<T> = (P: PaletteCouleurs) => T;

const cache = new WeakMap<StyleFactory<unknown>, Partial<Record<ColorScheme, unknown>>>();

/**
 * Feuille de style qui suit le mode : `const styles = useStyles(makeStyles)` dans le composant,
 * `const makeStyles = (P: PaletteCouleurs) => StyleSheet.create({ … })` en bas du fichier.
 * Chaque fabrique n'est évaluée qu'une fois par mode, comme l'était `StyleSheet.create` au chargement.
 */
export function useStyles<T>(factory: StyleFactory<T>): T {
  const { scheme } = useAppearance();
  let byScheme = cache.get(factory);
  if (!byScheme) {
    byScheme = {};
    cache.set(factory, byScheme);
  }
  if (!(scheme in byScheme)) byScheme[scheme] = factory(Palettes[scheme]);
  return byScheme[scheme] as T;
}

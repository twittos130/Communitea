/**
 * Couleurs, typos et espacements d'Akinza. Les couleurs existent en deux modes, clair et nuit :
 * dans un composant, on les lit via `usePalette()` (props, styles inline) ou `useStyles(makeStyles)`
 * (feuilles de style), jamais `Palette.` directement. Seul le code hors React (ex. la LED des
 * notifications) utilise la constante `Palette`.
 */

import '@/global.css';

import { Platform } from 'react-native';

/**
 * Palette « Citron et bordeaux » (direction Bento), retenue le 22/12/2026. C'est le mode clair,
 * et la référence de la marque.
 * Le citron, couleur de l'amitié et de l'énergie, porte les actions (boutons, compte à rebours) ;
 * le bordeaux, plus lisible sur fond clair, signale (anneaux, cœurs, badges, « vous »).
 * Les blocs alternent citron pâle et rose bordeaux ; une encre presque noire garde l'ensemble adulte.
 * Sur le citron, le texte est toujours à l'encre (le blanc y serait illisible).
 */
export const Palette = {
  craie: '#F8F5F0', // fond
  blanc: '#FFFFFF', // cartes
  encre: '#221A1D', // texte
  citron: '#FFD92E', // action principale
  bordeaux: '#7A1F3D', // accents, « vous », cœurs, badges
  citronPale: '#FFF3C4', // bloc « prochaine sortie »
  rose: '#F4DFE4', // bloc « table »
  brume: '#E6DCDA', // pastilles, silhouettes
  muted: '#76696C', // texte secondaire
  line: '#ECE3E1', // séparateurs
  creme: '#F1EDE7', // champs, onglets
  erreur: '#B3261E', // messages d'erreur
} as const;

/** Les douze rôles de la palette ; chaque mode leur donne une valeur. */
export type PaletteCouleurs = Record<keyof typeof Palette, string>;

/**
 * Mode nuit : la même identité sur fonds sombres. Les rôles ne changent pas, seules les valeurs bougent.
 * Repères : l'encre devient claire et la craie sombre (elles s'échangent presque) ; les blocs citron pâle
 * et rose s'assombrissent sans perdre leur teinte ; le bordeaux s'éclaircit pour rester lisible en texte
 * sur fond sombre ; le citron ne bouge pas, et le texte posé dessus reste `SurCitron`.
 */
export const PaletteNuit: PaletteCouleurs = {
  craie: '#1A1416', // fond : l'encre, presque
  blanc: '#261E21', // cartes, un cran plus clair que le fond
  encre: '#F3ECEE', // texte : la craie, presque (15:1 sur le fond)
  citron: '#FFD92E', // action principale, inchangé
  bordeaux: '#E27C9D', // framboise : le bordeaux d'origine ne ferait que 1,5:1 sur fond sombre (ici 6,6:1)
  citronPale: '#3B3312', // bloc « prochaine sortie » : ambre sombre
  rose: '#4A2733', // bloc « table » : prune sombre
  brume: '#4A3C41', // pastilles, silhouettes
  muted: '#A8989D', // texte secondaire (6,6:1 sur le fond, 4,6:1 sur les blocs)
  line: '#3A2F33', // séparateurs
  creme: '#2E2528', // champs, onglets
  erreur: '#F28B82', // messages d'erreur (7,6:1)
};

export type ColorScheme = 'light' | 'dark';

export const Palettes: Record<ColorScheme, PaletteCouleurs> = { light: Palette, dark: PaletteNuit };

/** Rôles sémantiques des composants `Themed*`, dérivés de la palette de chaque mode. */
const semantic = (p: PaletteCouleurs) => ({
  text: p.encre,
  background: p.craie,
  backgroundElement: p.blanc,
  backgroundSelected: p.line,
  textSecondary: p.muted,
});

export const Colors: Record<ColorScheme, ReturnType<typeof semantic>> = {
  light: semantic(Palette),
  dark: semantic(PaletteNuit),
};

export type ThemeColor = keyof typeof Colors.light;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

/** Couleur d'action d'Akinza : le citron, identique dans les deux modes (interrupteurs natifs). */
export const Accent = Palette.citron;

/** Texte posé sur le citron : toujours l'encre du mode clair, quel que soit le mode (le clair y serait illisible). */
export const SurCitron = Palette.encre;

/**
 * Familles chargées par expo-font dans le layout racine (@expo-google-fonts).
 * Avec une police personnalisée, la graisse se choisit par la famille, pas par fontWeight.
 */
export const Typo = {
  display: 'Gabarito_800ExtraBold',
  displayBold: 'Gabarito_700Bold',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const Radius = { card: 24, tile: 16, pill: 999 } as const;

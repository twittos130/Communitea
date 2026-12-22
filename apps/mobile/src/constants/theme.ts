/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

/**
 * Palette « Citron et lavande » (direction Bento), retenue le 22/12/2026.
 * Le citron, couleur de l'amitié et de l'énergie, porte les actions (boutons, compte à rebours) ;
 * le violet lavande, plus lisible sur fond clair, signale (anneaux, cœurs, badges, « vous »).
 * Les blocs alternent citron pâle et lavande ; une encre presque noire garde l'ensemble adulte.
 * Sur le citron, le texte est toujours à l'encre (le blanc y serait illisible).
 */
export const Palette = {
  craie: '#F8F5F0', // fond
  blanc: '#FFFFFF', // cartes
  encre: '#1B1A2E', // texte
  citron: '#FFD92E', // action principale
  violet: '#5B4BD6', // accents, « vous », cœurs, badges
  citronPale: '#FFF3C4', // bloc « prochaine sortie »
  lavande: '#E4DFFF', // bloc « table »
  brume: '#DCD8E6', // pastilles, silhouettes
  muted: '#6C6A7C', // texte secondaire
  line: '#E7E3EA', // séparateurs
  creme: '#F1EDE7', // champs, onglets
  erreur: '#B3261E', // messages d'erreur
} as const;

// L'identité est pensée en clair : le mode sombre reprend la même palette
// (app.json force "userInterfaceStyle": "light").
const light = {
  text: Palette.encre,
  background: Palette.craie,
  backgroundElement: Palette.blanc,
  backgroundSelected: Palette.line,
  textSecondary: Palette.muted,
};

export const Colors = { light, dark: light } as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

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

/** Couleur d'action d'Akinza : citron (texte à l'encre dessus). */
export const Accent = Palette.citron;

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

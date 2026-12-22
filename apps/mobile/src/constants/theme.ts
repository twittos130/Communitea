/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

/**
 * Palette « Sable et terracotta » retenue le 22/12/2026 (planche de design Akinza).
 * Une seule couleur forte, la terracotta, réservée au cœur du logo, aux boutons
 * et au compte à rebours ; les blocs se distinguent par des nuances de sable.
 */
export const Palette = {
  lin: '#F3EFE8', // fond
  blanc: '#FFFFFF', // cartes
  cafe: '#201C18', // texte, encre
  terracotta: '#B0532F', // accent
  sable: '#E9DCCB', // bloc « prochaine sortie »
  grege: '#E4DDD2', // bloc « table »
  taupe: '#DAD2C3', // pastilles, silhouettes
  muted: '#776D62', // texte secondaire
  line: '#E6E0D6', // séparateurs
  creme: '#EDE7DD', // champs, onglets
  erreur: '#A12D1F', // messages d'erreur
} as const;

// L'identité est pensée en clair : le mode sombre reprend la même palette
// (app.json force "userInterfaceStyle": "light").
const light = {
  text: Palette.cafe,
  background: Palette.lin,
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

/** Couleur principale d'Akinza : terracotta. */
export const Accent = Palette.terracotta;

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

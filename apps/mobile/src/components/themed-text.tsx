import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, Palette, ThemeColor, Typo } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  type?:
    | 'default'
    | 'title'
    | 'small'
    | 'smallBold'
    | 'subtitle'
    | 'heading'
    | 'eyebrow'
    | 'link'
    | 'linkPrimary'
    | 'code';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return <Text style={[{ color: theme[themeColor ?? 'text'] }, styles[type], style]} {...rest} />;
}

const styles = StyleSheet.create({
  small: { fontFamily: Typo.medium, fontSize: 14, lineHeight: 20 },
  smallBold: { fontFamily: Typo.bold, fontSize: 14, lineHeight: 20 },
  default: { fontFamily: Typo.regular, fontSize: 16, lineHeight: 24 },
  title: { fontFamily: Typo.display, fontSize: 40, lineHeight: 44, letterSpacing: -1 },
  subtitle: { fontFamily: Typo.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.6 },
  /** Titre de bloc, ex. « Dîner libanais, jeudi 20 h ». */
  heading: { fontFamily: Typo.display, fontSize: 22, lineHeight: 26, letterSpacing: -0.4 },
  /** Petite étiquette en capitales au-dessus d'un bloc, ex. « PROCHAINE SORTIE ». */
  eyebrow: { fontFamily: Typo.bold, fontSize: 11, lineHeight: 14, letterSpacing: 0.9, textTransform: 'uppercase' },
  link: { fontFamily: Typo.medium, lineHeight: 30, fontSize: 14 },
  linkPrimary: { fontFamily: Typo.semibold, lineHeight: 30, fontSize: 14, color: Palette.bordeaux },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: 12,
  },
});

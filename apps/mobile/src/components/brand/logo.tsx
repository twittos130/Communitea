import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Palette, Typo } from '@/constants/theme';

type MarkProps = { size?: number; heart?: string; roots?: string; strokeWidth?: number };

/** Le cœur qui prend racine : symbole d'Akinza. */
export function LogoMark({ size = 32, heart = Palette.terracotta, roots = Palette.cafe, strokeWidth = 7 }: MarkProps) {
  // Les props d'accessibilité vont sur un View : react-native-svg les passerait telles quelles
  // au <svg> du navigateur, ce que React refuse sur le web.
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Path
          d="M60 92 C 22 68, 14 42, 34 31 C 46 25, 57 31, 60 40 C 63 31, 74 25, 86 31 C 106 42, 98 68, 60 92 Z"
          fill="none"
          stroke={heart}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
        <Path
          d="M60 92 V 114 M60 98 L 46 112 M60 98 L 74 112"
          fill="none"
          stroke={roots}
          strokeWidth={strokeWidth - 2}
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}

/** Symbole + nom « akinza », pour les en-têtes. */
export function Logo({ size = 28, color = Palette.cafe }: { size?: number; color?: string }) {
  return (
    <View style={styles.row} accessible accessibilityRole="header" accessibilityLabel="Akinza">
      <LogoMark size={size} />
      <Text style={[styles.word, { fontSize: size * 0.68, color }]}>akinza</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  word: { fontFamily: Typo.display, letterSpacing: -0.6 },
});

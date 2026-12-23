import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Typo } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';

type MarkProps = { size?: number; heart?: string; roots?: string; strokeWidth?: number };

/** Le cœur qui prend racine : symbole d'Akinza. Sans couleurs données, bordeaux et encre du mode en cours. */
export function LogoMark({ size = 32, heart, roots, strokeWidth = 7 }: MarkProps) {
  const P = usePalette();
  // Les props d'accessibilité vont sur un View : react-native-svg les passerait telles quelles
  // au <svg> du navigateur, ce que React refuse sur le web.
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Path
          d="M60 92 C 22 68, 14 42, 34 31 C 46 25, 57 31, 60 40 C 63 31, 74 25, 86 31 C 106 42, 98 68, 60 92 Z"
          fill="none"
          stroke={heart ?? P.bordeaux}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
        <Path
          d="M60 92 V 114 M60 98 L 46 112 M60 98 L 74 112"
          fill="none"
          stroke={roots ?? P.encre}
          strokeWidth={strokeWidth - 2}
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}

/** Symbole + nom « akinza », pour les en-têtes. */
export function Logo({ size = 28, color }: { size?: number; color?: string }) {
  const P = usePalette();
  return (
    <View style={styles.row} accessible accessibilityRole="header" accessibilityLabel="Akinza">
      <LogoMark size={size} />
      <Text style={[styles.word, { fontSize: size * 0.68, color: color ?? P.encre }]}>akinza</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  word: { fontFamily: Typo.display, letterSpacing: -0.6 },
});

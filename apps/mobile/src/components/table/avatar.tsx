import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Typo } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';

type Props = {
  size?: number;
  /** Initiale affichée une fois le prénom révélé ; sinon une silhouette. */
  initial?: string | null;
  /** Par défaut : brume et blanc du mode en cours. */
  background?: string;
  color?: string;
  ring?: string;
};

/** Pastille de convive : silhouette avant la révélation, initiale ensuite. */
export function Avatar({ size = 48, initial, background, color, ring }: Props) {
  const P = usePalette();
  const fill = color ?? P.blanc;
  return (
    <View
      style={[
        styles.base,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: background ?? P.brume },
        ring ? { borderWidth: 3, borderColor: ring } : null,
      ]}
    >
      {initial ? (
        <Text style={[styles.initial, { color: fill, fontSize: size * 0.42 }]}>{initial}</Text>
      ) : (
        <Svg width={size} height={size} viewBox="0 0 40 40">
          <Circle cx={20} cy={16} r={7} fill={fill} />
          <Path d="M6 40c1.5-8 7-12 14-12s12.5 4 14 12z" fill={fill} />
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  initial: { fontFamily: Typo.display },
});

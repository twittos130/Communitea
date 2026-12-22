import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Palette, Typo } from '@/constants/theme';

type Props = {
  size?: number;
  /** Initiale affichée une fois le prénom révélé ; sinon une silhouette. */
  initial?: string | null;
  background?: string;
  color?: string;
  ring?: string;
};

/** Pastille de convive : silhouette avant la révélation, initiale ensuite. */
export function Avatar({ size = 48, initial, background = Palette.brume, color = Palette.blanc, ring }: Props) {
  return (
    <View
      style={[
        styles.base,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: background },
        ring ? { borderWidth: 3, borderColor: ring } : null,
      ]}
    >
      {initial ? (
        <Text style={[styles.initial, { color, fontSize: size * 0.42 }]}>{initial}</Text>
      ) : (
        <Svg width={size} height={size} viewBox="0 0 40 40">
          <Circle cx={20} cy={16} r={7} fill={color} />
          <Path d="M6 40c1.5-8 7-12 14-12s12.5 4 14 12z" fill={color} />
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  initial: { fontFamily: Typo.display },
});

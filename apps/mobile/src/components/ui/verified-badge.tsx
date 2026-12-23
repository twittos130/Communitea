import { StyleSheet, Text, View } from 'react-native';

import { Typo } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';

/** Pastille « profil vérifié » : une coche bordeaux dans un rond couleur carte. */
export function VerifiedBadge({ size = 18 }: { size?: number }) {
  const P = usePalette();
  return (
    <View
      style={[
        styles.badge,
        { width: size, height: size, borderRadius: size / 2, borderWidth: Math.max(1.5, size / 14), backgroundColor: P.blanc, borderColor: P.bordeaux },
      ]}
      accessible
      accessibilityLabel="Profil vérifié"
    >
      <Text style={[styles.check, { fontSize: size * 0.62, lineHeight: size * 0.8, color: P.bordeaux }]}>✓</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center' },
  check: { fontFamily: Typo.bold },
});

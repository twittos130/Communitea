import { StyleSheet, Text, View } from 'react-native';

import { Palette, Typo } from '@/constants/theme';

/** Pastille « profil vérifié » : une coche terracotta dans un rond blanc. */
export function VerifiedBadge({ size = 18 }: { size?: number }) {
  return (
    <View
      style={[styles.badge, { width: size, height: size, borderRadius: size / 2, borderWidth: Math.max(1.5, size / 14) }]}
      accessible
      accessibilityLabel="Profil vérifié"
    >
      <Text style={[styles.check, { fontSize: size * 0.62, lineHeight: size * 0.8 }]}>✓</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { backgroundColor: Palette.blanc, borderColor: Palette.terracotta, alignItems: 'center', justifyContent: 'center' },
  check: { color: Palette.terracotta, fontFamily: Typo.bold },
});

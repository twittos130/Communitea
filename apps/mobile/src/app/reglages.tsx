import { Stack } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { SignOutButton } from '@/components/sign-out-button';
import { ThemedText } from '@/components/themed-text';
import { Chip } from '@/components/ui/chip';
import { MaxContentWidth, Radius, Spacing, type PaletteCouleurs } from '@/constants/theme';
import { useStyles } from '@/hooks/use-styles';
import { APPEARANCE_OPTIONS, useAppearance } from '@/providers/appearance';

/** Réglages : l'apparence (automatique, clair ou nuit) et la déconnexion. */
export default function SettingsScreen() {
  const styles = useStyles(makeStyles);
  const { preference, setPreference } = useAppearance();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: '' }} />
      <ThemedText type="subtitle">Réglages</ThemedText>

      <View style={styles.card}>
        <ThemedText type="eyebrow">Apparence</ThemedText>
        <ThemedText type="small" style={styles.muted}>
          En automatique, Akinza suit le réglage de votre téléphone.
        </ThemedText>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {APPEARANCE_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              selected={preference === option.value}
              onPress={() => setPreference(option.value)}
            />
          ))}
        </View>
      </View>

      <SignOutButton />
    </ScrollView>
  );
}

const makeStyles = (P: PaletteCouleurs) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: P.craie },
    content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: 12, paddingBottom: Spacing.five },
    card: { backgroundColor: P.blanc, borderRadius: Radius.card, padding: 18, gap: 10 },
    muted: { color: P.muted },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  });

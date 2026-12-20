import { Link } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Accent, MaxContentWidth, Spacing } from '@/constants/theme';

export default function WelcomeScreen() {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedView style={styles.hero}>
          <ThemedText type="title">Akinza</ThemedText>
          <ThemedText style={styles.tagline}>
            Rencontrez les vôtres : des sorties à six avec des personnes qui partagent vos racines et votre foi.
          </ThemedText>
        </ThemedView>

        <Link href="/inscription/religion" asChild>
          <Pressable style={styles.button} accessibilityRole="button">
            <ThemedText style={styles.buttonText}>Je commence</ThemedText>
          </Pressable>
        </Link>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, flexDirection: 'row', justifyContent: 'center' },
  safeArea: {
    flex: 1,
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
    gap: Spacing.four,
  },
  hero: { flex: 1, justifyContent: 'center', gap: Spacing.three },
  tagline: { fontSize: 20, lineHeight: 28 },
  button: {
    backgroundColor: Accent,
    borderRadius: Spacing.four,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  buttonText: { color: '#ffffff', fontWeight: 700 },
});

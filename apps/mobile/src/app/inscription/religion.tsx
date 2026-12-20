import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { ReligionPicker } from '@/components/religion-picker';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Accent, MaxContentWidth, Spacing } from '@/constants/theme';

/**
 * Étape « Religion » du parcours d'inscription.
 * TODO : enregistrer le choix dans Supabase (table `sensitive_profiles`),
 * uniquement après l'écran de consentement aux données sensibles.
 */
export default function ReligionStep() {
  const [religionId, setReligionId] = useState<string | null>(null);

  return (
    <ThemedView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText type="subtitle">Quelle est votre religion ?</ThemedText>
        <ThemedText themeColor="textSecondary">
          Précisez autant que vous le souhaitez. Vous pouvez vous arrêter à n'importe quel niveau. Cette information
          n'est jamais affichée aux autres membres sans votre accord.
        </ThemedText>

        <ReligionPicker value={religionId} onChange={setReligionId} />

        <Pressable
          style={[styles.button, !religionId && styles.buttonDisabled]}
          disabled={!religionId}
          accessibilityRole="button"
        >
          <ThemedText style={styles.buttonText}>Continuer</ThemedText>
        </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.four,
  },
  button: {
    backgroundColor: Accent,
    borderRadius: Spacing.four,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  buttonDisabled: { opacity: 0.4 },
  buttonText: { color: '#ffffff', fontWeight: 700 },
});

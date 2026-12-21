import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useSession } from '@/providers/session';

export default function WelcomeScreen() {
  const { session, loading } = useSession();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedView style={styles.hero}>
          <ThemedText type="title">Akinza</ThemedText>
          <ThemedText style={styles.tagline}>
            Rencontrez les vôtres : des sorties à six avec des personnes qui partagent vos racines et votre foi.
          </ThemedText>
        </ThemedView>

        {!isSupabaseConfigured && (
          <ThemedText type="small" themeColor="textSecondary">
            Configuration manquante : copiez apps/mobile/.env.example en .env et renseignez vos clés Supabase.
          </ThemedText>
        )}

        <Button
          label={session ? 'Continuer mon inscription' : 'Je commence'}
          loading={loading}
          disabled={!isSupabaseConfigured}
          onPress={() => router.push(session ? '/inscription/identite' : '/connexion')}
        />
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
});

import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LogoMark } from '@/components/brand/logo';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing, Typo, type PaletteCouleurs } from '@/constants/theme';
import { useStyles } from '@/hooks/use-styles';
import { signOut } from '@/lib/auth';
import { hasProfile } from '@/lib/outings';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useSession } from '@/providers/session';

export default function WelcomeScreen() {
  const styles = useStyles(makeStyles);
  const { session, loading } = useSession();
  const [profileReady, setProfileReady] = useState<boolean | null>(null);

  useEffect(() => {
    if (!session) {
      setProfileReady(null);
      return;
    }
    hasProfile(session.user.id)
      .then(setProfileReady)
      .catch(() => setProfileReady(false));
  }, [session]);

  if (session && profileReady) return <Redirect href="/accueil" />;

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.hero}>
          <LogoMark size={72} />
          <ThemedText style={styles.word}>akinza</ThemedText>
          <ThemedText style={styles.tagline}>
            Des sorties à six avec des personnes qui partagent vos racines et votre foi.
          </ThemedText>
        </View>

        {!isSupabaseConfigured && (
          <ThemedText type="small" themeColor="textSecondary">
            Configuration manquante : copiez apps/mobile/.env.example en .env et renseignez vos clés Supabase.
          </ThemedText>
        )}

        {session ? (
          <View style={styles.actions}>
            <Button
              label="Continuer mon inscription"
              loading={loading || profileReady === null}
              onPress={() => router.push('/inscription/identite')}
            />
            <Button label="Se déconnecter" variant="secondary" onPress={() => signOut()} />
          </View>
        ) : (
          <View style={styles.actions}>
            <Button
              label="Créer un compte"
              loading={loading}
              disabled={!isSupabaseConfigured}
              onPress={() => router.push('/connexion/inscription')}
            />
            <Button
              label="Se connecter"
              variant="secondary"
              disabled={loading || !isSupabaseConfigured}
              onPress={() => router.push('/connexion')}
            />
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

const makeStyles = (P: PaletteCouleurs) =>
  StyleSheet.create({
    container: { flex: 1, flexDirection: 'row', justifyContent: 'center', backgroundColor: P.craie },
    safeArea: {
      flex: 1,
      maxWidth: MaxContentWidth,
      paddingHorizontal: Spacing.four,
      paddingBottom: Spacing.five,
      gap: Spacing.four,
    },
    actions: { gap: Spacing.three },
    hero: { flex: 1, justifyContent: 'center', gap: Spacing.three },
    word: { fontFamily: Typo.display, fontSize: 56, lineHeight: 60, letterSpacing: -1.5 },
    tagline: { fontSize: 20, lineHeight: 28, color: P.encre },
  });

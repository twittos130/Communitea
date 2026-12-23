import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LogoMark } from '@/components/brand/logo';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing, Typo, type PaletteCouleurs } from '@/constants/theme';
import { useStyles } from '@/hooks/use-styles';
import { isKnownMember, rememberMember } from '@/lib/known-member';
import { hasProfile } from '@/lib/outings';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useSession } from '@/providers/session';

export default function WelcomeScreen() {
  const styles = useStyles(makeStyles);
  const { session, loading } = useSession();
  const [knownMember] = useState(isKnownMember);
  const [profileReady, setProfileReady] = useState<boolean | null>(null);

  useEffect(() => {
    if (!session) {
      setProfileReady(null);
      return;
    }
    if (knownMember) return;
    hasProfile(session.user.id)
      .then((exists) => {
        if (exists) rememberMember();
        setProfileReady(exists);
      })
      .catch(() => setProfileReady(false));
  }, [session, knownMember]);

  // Membre déjà connu sur cet appareil : l'accueil s'ouvre sans attendre ; il revient ici si la session a expiré.
  if (knownMember && (loading || session)) return <Redirect href="/accueil" />;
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

        <Button
          label={session ? 'Continuer mon inscription' : 'Je commence'}
          loading={loading || (session !== null && profileReady === null)}
          disabled={!isSupabaseConfigured}
          onPress={() => router.push(session ? '/inscription/identite' : '/connexion')}
        />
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
    hero: { flex: 1, justifyContent: 'center', gap: Spacing.three },
    word: { fontFamily: Typo.display, fontSize: 56, lineHeight: 60, letterSpacing: -1.5 },
    tagline: { fontSize: 20, lineHeight: 28, color: P.encre },
  });

import { ACTIVITIES, COUNTRIES } from '@akinza/shared';
import { Redirect, router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Avatar } from '@/components/table/avatar';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Radius, Spacing, Typo, type PaletteCouleurs } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { useStyles } from '@/hooks/use-styles';
import { getCircle, type CircleMember } from '@/lib/after';
import { useSession, useUserId } from '@/providers/session';

const COUNTRY_LABEL = new Map(COUNTRIES.map((c) => [c.code, c.label]));
const dayMonth = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });

/** Mon cercle : les personnes avec qui l'envie de se revoir est réciproque. */
export default function CircleScreen() {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const { loading: sessionLoading } = useSession();
  const userId = useUserId();
  const [circle, setCircle] = useState<CircleMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userId) getCircle().then(setCircle, (e: Error) => setError(e.message));
  }, [userId]);

  if (!sessionLoading && !userId) return <Redirect href="/" />;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: '' }} />
      <ThemedText type="subtitle">Mon cercle</ThemedText>
      <ThemedText type="small" style={styles.muted}>
        Les personnes qui ont, comme vous, envie de se revoir. Nous essayons de vous réunir à vos prochaines tables.
      </ThemedText>

      {circle && circle.length === 0 && (
        <View style={[styles.card, { backgroundColor: P.citronPale }]}>
          <ThemedText type="heading">Votre cercle se construit</ThemedText>
          <ThemedText type="small">
            Après chaque sortie, dites-nous qui vous aimeriez revoir. Quand l’envie est réciproque, la personne apparaît ici.
          </ThemedText>
          <Button label="Choisir une sortie" variant="light" onPress={() => router.push('/sorties')} />
        </View>
      )}

      {circle?.map((m, i) => (
        <View key={i} style={styles.row}>
          <Avatar size={44} initial={m.firstName.charAt(0)} background={P.bordeaux} color={P.blanc} />
          <View style={styles.flex}>
            <ThemedText style={styles.name}>{m.firstName}</ThemedText>
            <ThemedText type="small" style={styles.muted}>
              {[m.originCountry ? COUNTRY_LABEL.get(m.originCountry) : null, `${ACTIVITIES[m.activity]} du ${dayMonth.format(m.metAt)}`]
                .filter(Boolean)
                .join(' · ')}
            </ThemedText>
          </View>
        </View>
      ))}

      {error && (
        <ThemedText type="small" style={styles.error} accessibilityRole="alert">
          {error}
        </ThemedText>
      )}
    </ScrollView>
  );
}

const makeStyles = (P: PaletteCouleurs) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: P.craie },
    content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: 12, paddingBottom: Spacing.five },
    muted: { color: P.muted },
    card: { borderRadius: Radius.card, padding: 18, gap: 10 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: P.blanc, borderRadius: Radius.tile, padding: 12 },
    flex: { flex: 1 },
    name: { fontFamily: Typo.displayBold, fontSize: 17 },
    error: { color: P.erreur },
  });

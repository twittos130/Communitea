import { ACTIVITIES, COUNTRIES } from '@akinza/shared';
import { Redirect, Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Palette, Radius, Spacing, Typo } from '@/constants/theme';
import {
  UNPLACED_LABEL,
  confirmEvent,
  getMatchingReview,
  isAdmin,
  rerunMatching,
  type ReviewEvent,
  type ReviewMember,
} from '@/lib/admin';
import { formatShortDate } from '@/lib/format';
import { useSession, useUserId } from '@/providers/session';

const COUNTRY_LABEL = new Map(COUNTRIES.map((c) => [c.code, c.label]));

/** Relecture des tables proposées par le matching automatique, avant qu'elles soient montrées aux membres. */
export default function AdminScreen() {
  const { loading: sessionLoading } = useSession();
  const userId = useUserId();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [events, setEvents] = useState<ReviewEvent[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setEvents(await getMatchingReview());
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    isAdmin().then((ok) => {
      setAllowed(ok);
      if (ok) load();
    });
  }, [userId, load]);

  if (!sessionLoading && !userId) return <Redirect href="/" />;
  if (allowed === false) return <Redirect href="/accueil" />;

  const act = async (eventId: string, action: (id: string) => Promise<void>) => {
    setBusy(eventId);
    try {
      await action(eventId);
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
    >
      <Stack.Screen options={{ title: '' }} />
      <ThemedText type="subtitle">Tables à valider</ThemedText>
      <ThemedText type="small" style={styles.muted}>
        Le matching tourne chaque heure et prépare les sorties qui commencent dans moins de 48 h. Les membres ne voient
        leur table qu’après votre validation.
      </ThemedText>

      {allowed && events.length === 0 && !error && (
        <View style={[styles.card, { backgroundColor: Palette.blanc }]}>
          <ThemedText type="heading">Rien à valider</ThemedText>
          <ThemedText type="small" style={styles.muted}>
            Les prochaines propositions apparaîtront ici.
          </ThemedText>
        </View>
      )}

      {events.map((event) => {
        const placed = event.tables.reduce((n, t) => n + t.members.length, 0);
        return (
          <View key={event.eventId} style={[styles.card, { backgroundColor: Palette.sable }]}>
            <ThemedText type="eyebrow">{formatShortDate(new Date(event.startsAt))}</ThemedText>
            <ThemedText type="heading">{ACTIVITIES[event.activity]}</ThemedText>
            <ThemedText type="small">
              {event.tables.length} {event.tables.length > 1 ? 'tables' : 'table'} · {placed}{' '}
              {placed > 1 ? 'personnes placées' : 'personne placée'} · {event.unplaced.length} sans table
            </ThemedText>
            {!event.hasVenue && (
              <ThemedText type="small" style={styles.warning}>
                Aucun lieu n’est encore associé à cette sortie.
              </ThemedText>
            )}

            {event.tables.map((table, i) => (
              <View key={table.id} style={styles.table}>
                <View style={styles.tableHead}>
                  <ThemedText style={styles.tableTitle}>Table {i + 1}</ThemedText>
                  <ThemedText type="small" style={styles.muted}>
                    affinité {table.score}
                  </ThemedText>
                </View>
                {table.members.map((m, j) => (
                  <ThemedText key={j} type="small">
                    {memberLine(m)}
                  </ThemedText>
                ))}
                {table.warnings.map((w) => (
                  <ThemedText key={w} type="small" style={styles.warning}>
                    {w}
                  </ThemedText>
                ))}
              </View>
            ))}

            {event.unplaced.length > 0 && (
              <View style={styles.table}>
                <ThemedText style={styles.tableTitle}>Sans table</ThemedText>
                {event.unplaced.map((u, j) => (
                  <ThemedText key={j} type="small">
                    {u.firstName} : {UNPLACED_LABEL[u.reason]}
                  </ThemedText>
                ))}
              </View>
            )}

            <Button
              label="Valider ces tables"
              loading={busy === event.eventId}
              onPress={() => act(event.eventId, confirmEvent)}
            />
            <Button
              label="Relancer le matching"
              variant="light"
              disabled={busy === event.eventId}
              onPress={() => act(event.eventId, rerunMatching)}
            />
          </View>
        );
      })}

      {error && (
        <ThemedText type="small" style={styles.error} accessibilityRole="alert">
          {error}
        </ThemedText>
      )}
    </ScrollView>
  );
}

function memberLine(m: ReviewMember): string {
  const country = m.originCountry ? (COUNTRY_LABEL.get(m.originCountry) ?? m.originCountry) : 'origine non précisée';
  return `${m.firstName} · ${m.gender === 'femme' ? 'F' : 'H'} · ${m.age} ans · ${country}`;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Palette.lin },
  content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: 12, paddingBottom: Spacing.five },
  card: { borderRadius: Radius.card, padding: 18, gap: 10 },
  table: { backgroundColor: Palette.blanc, borderRadius: Radius.tile, padding: 14, gap: 4 },
  tableHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  tableTitle: { fontFamily: Typo.displayBold, fontSize: 16 },
  muted: { color: Palette.muted },
  warning: { color: Palette.terracotta },
  error: { color: Palette.erreur },
});

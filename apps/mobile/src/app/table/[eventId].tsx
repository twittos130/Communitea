import { ACTIVITIES, countdown, LANGUAGES, type LanguageCode } from '@akinza/shared';
import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { RoundTable } from '@/components/table/round-table';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Radius, Spacing, Typo, type PaletteCouleurs } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { useStyles } from '@/hooks/use-styles';
import { formatHour, formatShortDate } from '@/lib/format';
import { getHomeSummary, getNextOuting, getTableCompanions, type Companion, type Outing } from '@/lib/outings';
import { useSession, useUserId } from '@/providers/session';

export default function TableScreen() {
  const styles = useStyles(makeStyles);
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { loading: sessionLoading } = useSession();
  const userId = useUserId();
  const now = useNow();
  const [outing, setOuting] = useState<Outing | null>(null);
  const [companions, setCompanions] = useState<Companion[]>([]);
  const [me, setMe] = useState<{ firstName: string; languages: LanguageCode[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId || !eventId) return;
    Promise.all([getNextOuting(userId), getTableCompanions(eventId), getHomeSummary(userId)])
      .then(([o, c, s]) => {
        setOuting(o && o.eventId === eventId ? o : null);
        setCompanions(c);
        setMe({ firstName: s.firstName, languages: s.languages });
      })
      .catch((e: Error) => setError(e.message));
  }, [userId, eventId]);

  if (!sessionLoading && !userId) return <Redirect href="/" />;

  const left = outing ? countdown(outing.startsAt, now) : null;
  const revealed = companions.some((c) => c.revealed);
  const shared = commonLanguages(me?.languages ?? [], companions);
  const revealAt = outing ? new Date(outing.startsAt.getTime() - 24 * 3600_000) : null;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: '' }} />

      {outing && (
        <View style={styles.titleBlock}>
          <ThemedText type="small" themeColor="textSecondary">
            {ACTIVITIES[outing.activity]} · {formatShortDate(outing.startsAt)}
          </ThemedText>
          <ThemedText type="subtitle">Votre table vous attend</ThemedText>
        </View>
      )}

      {left && !left.started && (
        <View style={styles.countdown} accessible accessibilityLabel={`Plus que ${left.days} jours, ${left.hours} heures et ${left.minutes} minutes`}>
          <Unit value={left.days} label={left.days > 1 ? 'jours' : 'jour'} />
          <Unit value={left.hours} label="heures" />
          <Unit value={left.minutes} label="minutes" />
        </View>
      )}

      <View style={styles.tablePanel}>
        <RoundTable companions={companions} myInitial={(me?.firstName ?? '').charAt(0) || '?'} />
      </View>

      <View style={styles.note}>
        <ThemedText type="small" style={styles.noteText}>
          {revealed
            ? outing?.venue
              ? `Rendez-vous : ${outing.venue.name}, ${outing.venue.address}.`
              : 'Les prénoms sont dévoilés. Le lieu arrive très vite.'
            : revealAt
              ? `Prénoms et lieu dévoilés la veille, à ${formatHour(revealAt)}.`
              : 'Prénoms et lieu dévoilés la veille de la sortie.'}
          {shared.length > 0 && ` Langue${shared.length > 1 ? 's' : ''} en commun : ${shared.map((l) => LANGUAGES[l].toLowerCase()).join(', ')}.`}
        </ThemedText>
      </View>

      {revealed && eventId && (
        <Button label="Ouvrir le groupe" onPress={() => router.push({ pathname: '/groupe/[eventId]', params: { eventId } })} />
      )}

      {error && (
        <ThemedText type="small" style={styles.error} accessibilityRole="alert">
          {error}
        </ThemedText>
      )}
    </ScrollView>
  );
}

function Unit({ value, label }: { value: number; label: string }) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.unit}>
      <ThemedText style={styles.unitValue}>{String(value).padStart(2, '0')}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.unitLabel}>
        {label}
      </ThemedText>
    </View>
  );
}

/** Langues que le membre partage avec tous les autres convives (hors français, sous-entendu). */
function commonLanguages(mine: LanguageCode[], companions: Companion[]): LanguageCode[] {
  if (companions.length === 0) return [];
  return mine.filter((l) => l !== 'fr' && companions.every((c) => c.languages.includes(l)));
}

const makeStyles = (P: PaletteCouleurs) =>
  StyleSheet.create({
    content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: 12, paddingBottom: Spacing.five },
    titleBlock: { gap: 2, paddingHorizontal: Spacing.one },
    countdown: { flexDirection: 'row', gap: 8 },
    unit: { flex: 1, backgroundColor: P.blanc, borderRadius: Radius.tile + 2, paddingVertical: 10, alignItems: 'center' },
    unitValue: { fontFamily: Typo.display, fontSize: 30, lineHeight: 34, color: P.bordeaux },
    unitLabel: { fontSize: 11, lineHeight: 14 },
    tablePanel: { backgroundColor: P.rose, borderRadius: Radius.card + 2, alignItems: 'center', paddingVertical: 14 },
    note: { backgroundColor: P.citronPale, borderRadius: Radius.tile + 2, padding: 14 },
    noteText: { color: P.encre, lineHeight: 19 },
    error: { color: P.erreur },
  });

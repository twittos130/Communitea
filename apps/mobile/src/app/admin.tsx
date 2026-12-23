import { ACTIVITIES, ACTIVITY_SHORT, BOOKING_CLOSES_HOURS, COUNTRIES, type ActivityType } from '@akinza/shared';
import { Redirect, Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Image } from 'expo-image';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { TextField } from '@/components/ui/text-field';
import { MaxContentWidth, Radius, Spacing, Typo, type PaletteCouleurs } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { useStyles } from '@/hooks/use-styles';
import {
  UNPLACED_LABEL,
  confirmEvent,
  createEvent,
  getPendingVerifications,
  getReports,
  reviewVerification,
  type PendingVerification,
  handleReport,
  type AdminReport,
  getMatchingReview,
  isAdmin,
  rerunMatching,
  type ReviewEvent,
  type ReviewMember,
} from '@/lib/admin';
import { REPORT_REASONS } from '@/lib/after';
import { GESTURES } from '@/lib/verification';
import { formatShortDate, parseParisDateTime } from '@/lib/format';
import { useSession, useUserId } from '@/providers/session';

const COUNTRY_LABEL = new Map(COUNTRIES.map((c) => [c.code, c.label]));

/** Relecture des tables proposées par le matching automatique, avant qu'elles soient montrées aux membres. */
export default function AdminScreen() {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const { loading: sessionLoading } = useSession();
  const userId = useUserId();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [events, setEvents] = useState<ReviewEvent[]>([]);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [verifications, setVerifications] = useState<(PendingVerification & { photoUrl: string | null })[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [ev, rp, vf] = await Promise.all([getMatchingReview(), getReports(), getPendingVerifications()]);
      setEvents(ev);
      setReports(rp);
      setVerifications(vf);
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
      <ThemedText type="subtitle">Espace admin</ThemedText>
      <ThemedText type="small" style={styles.muted}>
        Le matching tourne chaque heure et prépare les sorties qui commencent dans moins de 48 h. Les membres ne voient
        leur table qu’après votre validation.
      </ThemedText>

      {verifications.length > 0 && (
        <>
          <ThemedText type="heading" style={styles.section}>
            Selfies à vérifier
          </ThemedText>
          {verifications.map((v) => (
            <View key={v.id} style={[styles.table, styles.reportCard]}>
              <ThemedText style={styles.tableTitle}>
                {v.firstName} · {v.gender === 'femme' ? 'F' : 'H'} · {v.age} ans
              </ThemedText>
              <ThemedText type="small">Geste demandé : {GESTURES[v.gesture] ?? v.gesture}</ThemedText>
              {v.photoUrl ? (
                <Image source={{ uri: v.photoUrl }} style={styles.selfie} contentFit="cover" accessibilityLabel={`Selfie de ${v.firstName}`} />
              ) : (
                <ThemedText type="small" style={styles.muted}>
                  Photo indisponible.
                </ThemedText>
              )}
              <Button label="Valider le profil" loading={busy === v.id} onPress={() => act(v.id, (id) => reviewVerification(id, true, null))} />
              <View style={styles.rejectRow}>
                {(['photo', 'geste', 'profil'] as const).map((r) => (
                  <View key={r} style={styles.flex}>
                    <Button
                      label={r === 'photo' ? 'Floue' : r === 'geste' ? 'Sans geste' : 'Incohérent'}
                      variant="light"
                      disabled={busy === v.id}
                      onPress={() => act(v.id, (id) => reviewVerification(id, false, r))}
                    />
                  </View>
                ))}
              </View>
            </View>
          ))}
        </>
      )}

      {reports.length > 0 && (
        <>
          <ThemedText type="heading" style={styles.section}>
            Signalements
          </ThemedText>
          {reports.map((r) => (
            <View key={r.id} style={[styles.table, styles.reportCard]}>
              <ThemedText style={styles.tableTitle}>
                {r.reported} · {REPORT_REASONS[r.reason]}
              </ThemedText>
              <ThemedText type="small" style={styles.muted}>
                Signalé par {r.reporter}, {formatShortDate(new Date(r.createdAt))}
                {r.reportedCount > 1 ? ` · ${r.reportedCount} signalements au total` : ''}
              </ThemedText>
              {r.details && <ThemedText type="small">« {r.details} »</ThemedText>}
              <Button label="Marquer comme traité" variant="secondary" onPress={() => handleReport(r.id).then(load, (e: Error) => setError(e.message))} />
            </View>
          ))}
        </>
      )}

      {allowed && <NewEventForm />}

      <ThemedText type="heading" style={styles.section}>
        Tables à valider
      </ThemedText>

      {allowed && events.length === 0 && !error && (
        <View style={[styles.card, { backgroundColor: P.blanc }]}>
          <ThemedText type="heading">Rien à valider</ThemedText>
          <ThemedText type="small" style={styles.muted}>
            Les prochaines propositions apparaîtront ici.
          </ThemedText>
        </View>
      )}

      {events.map((event) => {
        const placed = event.tables.reduce((n, t) => n + t.members.length, 0);
        return (
          <View key={event.eventId} style={[styles.card, { backgroundColor: P.citronPale }]}>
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

const ACTIVITY_ORDER: ActivityType[] = ['diner', 'verre-cafe', 'sport', 'celebration'];

/** Ouvre une nouvelle date à la réservation. */
function NewEventForm() {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const [activity, setActivity] = useState<ActivityType>('diner');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('20:00');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const startsAt = parseParisDateTime(date, time);
  const tooSoon = startsAt !== null && startsAt.getTime() <= Date.now() + BOOKING_CLOSES_HOURS * 3600_000;

  const submit = async () => {
    if (!startsAt || tooSoon) return;
    setBusy(true);
    setMessage(null);
    try {
      await createEvent(activity, startsAt);
      setMessage({ text: `Sortie ouverte : ${ACTIVITIES[activity]}, ${formatShortDate(startsAt)}.`, error: false });
      setDate('');
    } catch (e) {
      setMessage({ text: (e as Error).message, error: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: P.blanc }]}>
      <ThemedText type="heading">Nouvelle sortie</ThemedText>
      <View style={styles.chips}>
        {ACTIVITY_ORDER.map((a) => (
          <Chip key={a} label={ACTIVITY_SHORT[a]} selected={activity === a} onPress={() => setActivity(a)} />
        ))}
      </View>
      <View style={styles.fields}>
        <View style={styles.flex}>
          <TextField label="Date" placeholder="JJ/MM/AAAA" value={date} onChangeText={setDate} keyboardType="numbers-and-punctuation" />
        </View>
        <View style={styles.flex}>
          <TextField label="Heure (Paris)" placeholder="20:00" value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" />
        </View>
      </View>
      {tooSoon && (
        <ThemedText type="small" style={styles.warning}>
          Une sortie s’ouvre au moins {BOOKING_CLOSES_HOURS} h à l’avance.
        </ThemedText>
      )}
      <Button label="Ouvrir la réservation" disabled={!startsAt || tooSoon} loading={busy} onPress={submit} />
      {message && (
        <ThemedText type="small" style={message.error ? styles.error : styles.muted} accessibilityRole="alert">
          {message.text}
        </ThemedText>
      )}
    </View>
  );
}

function memberLine(m: ReviewMember): string {
  const country = m.originCountry ? (COUNTRY_LABEL.get(m.originCountry) ?? m.originCountry) : 'origine non précisée';
  return `${m.firstName} · ${m.gender === 'femme' ? 'F' : 'H'} · ${m.age} ans · ${country}`;
}

const makeStyles = (P: PaletteCouleurs) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: P.craie },
    content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: 12, paddingBottom: Spacing.five },
    card: { borderRadius: Radius.card, padding: 18, gap: 10 },
    table: { backgroundColor: P.blanc, borderRadius: Radius.tile, padding: 14, gap: 4 },
    tableHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
    tableTitle: { fontFamily: Typo.displayBold, fontSize: 16 },
    muted: { color: P.muted },
    section: { marginTop: Spacing.two },
    selfie: { width: '100%', aspectRatio: 3 / 4, borderRadius: Radius.tile, backgroundColor: P.creme },
    rejectRow: { flexDirection: 'row', gap: 8 },
    reportCard: { gap: 8, borderWidth: 1, borderColor: P.bordeaux },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    fields: { flexDirection: 'row', gap: 12 },
    flex: { flex: 1 },
    warning: { color: P.bordeaux },
    error: { color: P.erreur },
  });

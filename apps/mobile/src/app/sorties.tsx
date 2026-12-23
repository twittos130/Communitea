import { ACTIVITIES, ACTIVITY_SHORT, SUBSCRIPTION_PRICE_LABEL, type ActivityType } from '@akinza/shared';
import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { MaxContentWidth, Radius, Spacing, Typo, type PaletteCouleurs } from '@/constants/theme';
import { useOnReturn } from '@/hooks/use-on-return';
import { usePalette } from '@/hooks/use-palette';
import { useStyles } from '@/hooks/use-styles';
import {
  BOOKING_REFUSED,
  bookEvent,
  cancelBooking,
  getBookingRights,
  getOpenEvents,
  openCheckout,
  type BookingRights,
  type OpenEvent,
} from '@/lib/bookings';
import { formatDayAndHour } from '@/lib/format';
import { registerForPush } from '@/lib/notifications';
import { useSession, useUserId } from '@/providers/session';

const ORDER: ActivityType[] = ['diner', 'verre-cafe', 'sport', 'celebration'];
/** Teinte de chaque activité, dans la palette du mode en cours. */
const activityTint = (P: PaletteCouleurs): Record<ActivityType, string> => ({
  diner: P.citronPale,
  'verre-cafe': P.rose,
  sport: P.brume,
  celebration: P.creme,
});

const dayMonth = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });

/** Choisir une sortie : les dates ouvertes, la réservation et l'abonnement si besoin. */
export default function OutingsScreen() {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const { activite } = useLocalSearchParams<{ activite?: string }>();
  const { loading: sessionLoading } = useSession();
  const userId = useUserId();
  const [filter, setFilter] = useState<ActivityType | null>(
    activite && activite in ACTIVITIES ? (activite as ActivityType) : null,
  );
  const [events, setEvents] = useState<OpenEvent[] | null>(null);
  const [rights, setRights] = useState<BookingRights | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; subscribe?: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const [e, r] = await Promise.all([getOpenEvents(userId), getBookingRights()]);
      setEvents(e);
      setRights(r);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);
  useOnReturn(load);

  if (!sessionLoading && !userId) return <Redirect href="/" />;

  const visible = (events ?? []).filter((e) => !filter || e.activity === filter);

  const book = async (event: OpenEvent) => {
    setBusy(event.id);
    setNotice(null);
    try {
      const result = await bookEvent(event.id);
      if (result.ok) {
        // Le bon moment pour demander : la table se formera et nous voulons pouvoir prévenir.
        registerForPush({ ask: true });
        setNotice({
          text: result.freeTrial
            ? 'C’est réservé, et c’est offert ! Votre table vous sera dévoilée petit à petit.'
            : 'C’est réservé ! Votre table vous sera dévoilée petit à petit.',
        });
      } else {
        setNotice({ text: BOOKING_REFUSED[result.reason], subscribe: result.reason === 'abonnement' });
      }
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const cancel = async (event: OpenEvent) => {
    setBusy(event.id);
    setNotice(null);
    try {
      const ok = await cancelBooking(event.id);
      setNotice({ text: ok ? 'Votre réservation est annulée.' : BOOKING_REFUSED.ferme });
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const subscribe = async () => {
    setError(null);
    try {
      await openCheckout();
      await load();
    } catch (e) {
      setError((e as Error).message);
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
      <ThemedText type="subtitle">Choisir une sortie</ThemedText>
      <ThemedText type="small" style={styles.muted}>
        Réservez jusqu’à 48 h avant. Nous formons ensuite votre table de six.
      </ThemedText>

      {rights && (
        <View style={[styles.rights, { backgroundColor: rights === 'aucun' ? P.blanc : P.rose }]}>
          <ThemedText type="eyebrow">{rights === 'offert' ? 'Offert' : rights === 'abonne' ? 'Abonnement' : 'Sans abonnement'}</ThemedText>
          <ThemedText style={styles.rightsText}>
            {rights === 'offert'
              ? 'Votre 1re sortie est pour nous'
              : rights === 'abonne'
                ? 'Sorties illimitées avec votre abonnement'
                : `Sorties illimitées pour ${SUBSCRIPTION_PRICE_LABEL}`}
          </ThemedText>
          {rights === 'aucun' && <Button label="S’abonner" onPress={subscribe} />}
        </View>
      )}

      <View style={styles.chips}>
        <Chip label="Toutes" selected={filter === null} onPress={() => setFilter(null)} />
        {ORDER.map((a) => (
          <Chip key={a} label={ACTIVITY_SHORT[a]} selected={filter === a} onPress={() => setFilter(a)} />
        ))}
      </View>

      {notice && (
        <View style={styles.notice} accessibilityRole="alert">
          <ThemedText type="small">{notice.text}</ThemedText>
          {notice.subscribe && <Button label={`S’abonner, ${SUBSCRIPTION_PRICE_LABEL}`} onPress={subscribe} />}
          {notice.text === BOOKING_REFUSED.profil && (
            <Button label="Compléter mon profil" variant="light" onPress={() => router.push('/inscription/consentement')} />
          )}
        </View>
      )}

      {events && visible.length === 0 && (
        <View style={[styles.card, { backgroundColor: P.blanc }]}>
          <ThemedText type="heading">Pas encore de date</ThemedText>
          <ThemedText type="small" style={styles.muted}>
            {filter ? `Aucune sortie « ${ACTIVITIES[filter]} » n’est ouverte pour l’instant.` : 'Aucune sortie n’est ouverte pour l’instant.'}{' '}
            Revenez bientôt : de nouvelles dates ouvrent chaque semaine.
          </ThemedText>
        </View>
      )}

      {visible.map((event) => (
        <View key={event.id} style={[styles.card, { backgroundColor: activityTint(P)[event.activity] }]}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <ThemedText type="eyebrow">{dayMonth.format(event.startsAt)}</ThemedText>
              <ThemedText type="heading">{ACTIVITIES[event.activity]}</ThemedText>
              <ThemedText type="small">{capitalize(formatDayAndHour(event.startsAt))} · Paris</ThemedText>
            </View>
            {event.booked && (
              <View style={styles.badge}>
                <ThemedText style={styles.badgeText}>{event.freeTrial ? 'Réservé · offert' : 'Réservé'}</ThemedText>
              </View>
            )}
          </View>
          {event.booked ? (
            <Button label="Annuler ma réservation" variant="light" loading={busy === event.id} onPress={() => cancel(event)} />
          ) : (
            <Button label="Réserver ma place" loading={busy === event.id} onPress={() => book(event)} />
          )}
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

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const makeStyles = (P: PaletteCouleurs) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: P.craie },
    content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: 12, paddingBottom: Spacing.five },
    muted: { color: P.muted },
    rights: { borderRadius: Radius.card, padding: 16, gap: 8 },
    rightsText: { fontFamily: Typo.displayBold, fontSize: 17, lineHeight: 22 },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
    notice: { backgroundColor: P.blanc, borderRadius: Radius.tile, padding: 14, gap: 10, borderWidth: 1, borderColor: P.line },
    card: { borderRadius: Radius.card, padding: 18, gap: 14 },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    flex: { flex: 1, gap: 4 },
    badge: { backgroundColor: P.encre, borderRadius: Radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
    badgeText: { color: P.blanc, fontFamily: Typo.bold, fontSize: 12, lineHeight: 16 },
    error: { color: P.erreur },
  });

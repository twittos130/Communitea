import { ACTIVITIES, ACTIVITY_SHORT, BOOKING_CLOSES_HOURS, type ActivityType } from '@akinza/shared';
import { Redirect, Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { TextField } from '@/components/ui/text-field';
import { MaxContentWidth, Radius, Spacing, Typo, type PaletteCouleurs } from '@/constants/theme';
import { useAdminGuard } from '@/hooks/use-admin-guard';
import { usePalette } from '@/hooks/use-palette';
import { useStyles } from '@/hooks/use-styles';
import { formatShortDate, parseParisDateTime, splitParisDateTime } from '@/lib/format';
import {
  EVENT_REFUSED,
  EVENT_STATUS,
  cancelEvent,
  createEvent,
  listEvents,
  listVenues,
  updateEvent,
  type AdminEvent,
  type Venue,
} from '@/lib/gestion';

const ACTIVITY_ORDER: ActivityType[] = ['diner', 'verre-cafe', 'sport', 'celebration'];

/** Sorties : les ouvrir, les modifier, les annuler. */
export default function ManageEventsScreen() {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const { allowed, signedOut } = useAdminGuard();
  const [events, setEvents] = useState<AdminEvent[]>([]);
  const [venues, setVenues] = useState<Venue[]>([]);
  const [editing, setEditing] = useState<AdminEvent | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [ev, ve] = await Promise.all([listEvents(), listVenues()]);
      setEvents(ev);
      setVenues(ve);
    } catch (e) {
      setMessage({ text: (e as Error).message, error: true });
    }
  }, []);

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  if (signedOut) return <Redirect href="/" />;
  if (allowed === false) return <Redirect href="/accueil" />;

  const remove = async (event: AdminEvent) => {
    if (confirming !== event.id) {
      setConfirming(event.id);
      return;
    }
    setBusy(event.id);
    setConfirming(null);
    try {
      const result = await cancelEvent(event.id);
      setMessage(
        result.ok
          ? { text: result.deleted ? 'Sortie supprimée.' : 'Sortie annulée : les inscrits sont prévenus.', error: false }
          : { text: EVENT_REFUSED[result.reason], error: true },
      );
      if (editing?.id === event.id) setEditing(null);
      await load();
    } catch (e) {
      setMessage({ text: (e as Error).message, error: true });
    } finally {
      setBusy(null);
    }
  };

  const upcoming = events.filter((e) => new Date(e.startsAt).getTime() > Date.now());
  const past = events.filter((e) => new Date(e.startsAt).getTime() <= Date.now());

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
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
      <ThemedText type="subtitle">Sorties</ThemedText>

      {allowed && (
        <EventForm
          key={editing?.id ?? 'nouvelle'}
          event={editing}
          venues={venues}
          onDone={async (text) => {
            setEditing(null);
            setMessage({ text, error: false });
            await load();
          }}
          onCancel={() => setEditing(null)}
        />
      )}

      {message && (
        <ThemedText type="small" style={message.error ? styles.error : styles.muted} accessibilityRole="alert">
          {message.text}
        </ThemedText>
      )}

      <ThemedText type="heading" style={styles.section}>
        À venir
      </ThemedText>
      {allowed && upcoming.length === 0 && (
        <ThemedText type="small" style={styles.muted}>
          Aucune sortie à venir. Ouvrez-en une avec le formulaire ci-dessus.
        </ThemedText>
      )}
      {upcoming.map((event) => (
        <View key={event.id} style={[styles.card, { backgroundColor: event.status === 'cancelled' ? P.brume : P.blanc }]}>
          <ThemedText type="eyebrow">{formatShortDate(new Date(event.startsAt))}</ThemedText>
          <ThemedText style={styles.title}>{ACTIVITIES[event.activity]}</ThemedText>
          <ThemedText type="small" style={styles.muted}>
            {EVENT_STATUS[event.status]} · {event.bookings} {event.bookings > 1 ? 'réservations' : 'réservation'}
          </ThemedText>
          <ThemedText type="small" style={event.venueName ? undefined : styles.warning}>
            {event.venueName ? `Lieu : ${event.venueName}` : 'Aucun lieu associé'}
          </ThemedText>
          {event.status !== 'cancelled' && (
            <View style={styles.row}>
              <View style={styles.flex}>
                <Button label="Modifier" variant="secondary" onPress={() => setEditing(event)} />
              </View>
              <View style={styles.flex}>
                <Button
                  label={confirming === event.id ? 'Confirmer' : event.bookings > 0 ? 'Annuler' : 'Supprimer'}
                  variant="light"
                  loading={busy === event.id}
                  onPress={() => remove(event)}
                />
              </View>
            </View>
          )}
          {confirming === event.id && (
            <ThemedText type="small" style={styles.warning}>
              {event.bookings > 0
                ? `Les ${event.bookings} inscrits seront prévenus et leur réservation libérée. Touchez « Confirmer ».`
                : 'Personne n’a réservé : la sortie sera supprimée. Touchez « Confirmer ».'}
            </ThemedText>
          )}
        </View>
      ))}

      {past.length > 0 && (
        <>
          <ThemedText type="heading" style={styles.section}>
            Ce dernier mois
          </ThemedText>
          {past.map((event) => (
            <View key={event.id} style={[styles.card, { backgroundColor: P.creme }]}>
              <ThemedText type="eyebrow">{formatShortDate(new Date(event.startsAt))}</ThemedText>
              <ThemedText style={styles.title}>{ACTIVITIES[event.activity]}</ThemedText>
              <ThemedText type="small" style={styles.muted}>
                {EVENT_STATUS[event.status]} · {event.bookings} {event.bookings > 1 ? 'réservations' : 'réservation'}
                {event.venueName ? ` · ${event.venueName}` : ''}
              </ThemedText>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

type FormProps = {
  event: AdminEvent | null;
  venues: Venue[];
  onDone: (message: string) => void;
  onCancel: () => void;
};

/** Création (event = null) ou modification d'une sortie. */
function EventForm({ event, venues, onDone, onCancel }: FormProps) {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const initial = event ? splitParisDateTime(new Date(event.startsAt)) : { date: '', time: '20:00' };
  const [activity, setActivity] = useState<ActivityType>(event?.activity ?? 'diner');
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [venueId, setVenueId] = useState<string | null>(event?.venueId ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startsAt = parseParisDateTime(date, time);
  const dateChanged = !event || (startsAt !== null && startsAt.getTime() !== new Date(event.startsAt).getTime());
  const tooSoon = dateChanged && startsAt !== null && startsAt.getTime() <= Date.now() + BOOKING_CLOSES_HOURS * 3600_000;
  const matchingVenues = venues.filter((v) => v.kind === activity);

  const submit = async () => {
    if (!startsAt || tooSoon) return;
    setBusy(true);
    setError(null);
    try {
      if (event) {
        const result = await updateEvent(event.id, { activity, startsAt, venueId });
        if (!result.ok) {
          setError(EVENT_REFUSED[result.reason]);
          return;
        }
        onDone('Sortie modifiée.');
      } else {
        await createEvent(activity, startsAt, venueId);
        onDone(`Sortie ouverte : ${ACTIVITIES[activity]}, ${formatShortDate(startsAt)}.`);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: event ? P.citronPale : P.blanc }]}>
      <ThemedText type="heading">{event ? 'Modifier la sortie' : 'Nouvelle sortie'}</ThemedText>
      <View style={styles.chips}>
        {ACTIVITY_ORDER.map((a) => (
          <Chip
            key={a}
            label={ACTIVITY_SHORT[a]}
            selected={activity === a}
            onPress={() => {
              setActivity(a);
              if (venues.find((v) => v.id === venueId)?.kind !== a) setVenueId(null);
            }}
          />
        ))}
      </View>
      <View style={styles.row}>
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

      <ThemedText type="smallBold">Lieu</ThemedText>
      <View style={styles.chips}>
        <Chip label="À choisir plus tard" selected={venueId === null} onPress={() => setVenueId(null)} />
        {matchingVenues.map((v) => (
          <Chip key={v.id} label={v.name} selected={venueId === v.id} onPress={() => setVenueId(v.id)} />
        ))}
      </View>
      {matchingVenues.length === 0 && (
        <ThemedText type="small" style={styles.muted}>
          Aucun lieu pour cette activité : ajoutez-en depuis « Lieux ».
        </ThemedText>
      )}

      <Button label={event ? 'Enregistrer' : 'Ouvrir la réservation'} disabled={!startsAt || tooSoon} loading={busy} onPress={submit} />
      {event && <Button label="Abandonner la modification" variant="light" onPress={onCancel} />}
      {error && (
        <ThemedText type="small" style={styles.error} accessibilityRole="alert">
          {error}
        </ThemedText>
      )}
    </View>
  );
}

const makeStyles = (P: PaletteCouleurs) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: P.craie },
    content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: 12, paddingBottom: Spacing.five },
    card: { borderRadius: Radius.card, padding: 18, gap: 8 },
    title: { fontFamily: Typo.displayBold, fontSize: 18 },
    section: { marginTop: Spacing.two },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    row: { flexDirection: 'row', gap: 12 },
    flex: { flex: 1 },
    muted: { color: P.muted },
    warning: { color: P.bordeaux },
    error: { color: P.erreur },
  });

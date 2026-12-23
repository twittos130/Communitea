import { ACTIVITIES, ACTIVITY_SHORT, VENUE_OPTIONS, type ActivityType, type VenueOption } from '@akinza/shared';
import { Redirect, Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { TextField } from '@/components/ui/text-field';
import { MaxContentWidth, Radius, Spacing, Typo, type PaletteCouleurs } from '@/constants/theme';
import { useAdminGuard } from '@/hooks/use-admin-guard';
import { usePalette } from '@/hooks/use-palette';
import { useStyles } from '@/hooks/use-styles';
import { deleteVenue, listVenues, saveVenue, type Venue } from '@/lib/gestion';

const ACTIVITY_ORDER: ActivityType[] = ['diner', 'verre-cafe', 'sport', 'celebration'];
const OPTION_ORDER = Object.keys(VENUE_OPTIONS) as VenueOption[];

/** Lieux partenaires : restaurants, cafés, lieux de culte, rendez-vous sportifs. */
export default function ManageVenuesScreen() {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const { allowed, signedOut } = useAdminGuard();
  const [venues, setVenues] = useState<Venue[]>([]);
  const [editing, setEditing] = useState<Venue | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const load = useCallback(async () => {
    try {
      setVenues(await listVenues());
    } catch (e) {
      setMessage({ text: (e as Error).message, error: true });
    }
  }, []);

  useEffect(() => {
    if (allowed) load();
  }, [allowed, load]);

  if (signedOut) return <Redirect href="/" />;
  if (allowed === false) return <Redirect href="/accueil" />;

  const remove = async (venue: Venue) => {
    if (confirming !== venue.id) {
      setConfirming(venue.id);
      return;
    }
    setConfirming(null);
    try {
      const { ok } = await deleteVenue(venue.id);
      setMessage(
        ok
          ? { text: `${venue.name} est supprimé.`, error: false }
          : { text: 'Ce lieu est utilisé par une sortie : changez d’abord le lieu de cette sortie.', error: true },
      );
      if (editing?.id === venue.id) setEditing(null);
      await load();
    } catch (e) {
      setMessage({ text: (e as Error).message, error: true });
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: '' }} />
      <ThemedText type="subtitle">Lieux</ThemedText>
      <ThemedText type="small" style={styles.muted}>
        Le lieu d’une sortie n’est révélé qu’aux membres placés à table, la veille.
      </ThemedText>

      {allowed && (
        <VenueForm
          key={editing?.id ?? 'nouveau'}
          venue={editing}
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

      {allowed && venues.length === 0 && (
        <ThemedText type="small" style={styles.muted}>
          Aucun lieu pour l’instant.
        </ThemedText>
      )}

      {venues.map((venue) => (
        <View key={venue.id} style={[styles.card, { backgroundColor: P.blanc }]}>
          <ThemedText type="eyebrow">{ACTIVITIES[venue.kind]}</ThemedText>
          <ThemedText style={styles.title}>{venue.name}</ThemedText>
          <ThemedText type="small">{venue.address}</ThemedText>
          {venue.options.length > 0 && (
            <ThemedText type="small" style={styles.muted}>
              {venue.options.map((o) => VENUE_OPTIONS[o] ?? o).join(' · ')}
            </ThemedText>
          )}
          <View style={styles.row}>
            <View style={styles.flex}>
              <Button label="Modifier" variant="secondary" onPress={() => setEditing(venue)} />
            </View>
            <View style={styles.flex}>
              <Button label={confirming === venue.id ? 'Confirmer' : 'Supprimer'} variant="light" onPress={() => remove(venue)} />
            </View>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

type FormProps = { venue: Venue | null; onDone: (message: string) => void; onCancel: () => void };

function VenueForm({ venue, onDone, onCancel }: FormProps) {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const [name, setName] = useState(venue?.name ?? '');
  const [address, setAddress] = useState(venue?.address ?? '');
  const [kind, setKind] = useState<ActivityType>(venue?.kind ?? 'diner');
  const [options, setOptions] = useState<VenueOption[]>(venue?.options ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = name.trim().length > 1 && address.trim().length > 4;

  const toggle = (o: VenueOption) => setOptions(options.includes(o) ? options.filter((x) => x !== o) : [...options, o]);

  const submit = async () => {
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      await saveVenue(venue?.id ?? null, { name: name.trim(), address: address.trim(), kind, options });
      onDone(venue ? 'Lieu modifié.' : `${name.trim()} est ajouté.`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: venue ? P.citronPale : P.rose }]}>
      <ThemedText type="heading">{venue ? 'Modifier le lieu' : 'Nouveau lieu'}</ThemedText>
      <TextField label="Nom" placeholder="Ex. Chez Mima" value={name} onChangeText={setName} />
      <TextField label="Adresse" placeholder="Ex. 12 rue de Charonne, Paris 11e" value={address} onChangeText={setAddress} />
      <ThemedText type="smallBold">Activité</ThemedText>
      <View style={styles.chips}>
        {ACTIVITY_ORDER.map((a) => (
          <Chip key={a} label={ACTIVITY_SHORT[a]} selected={kind === a} onPress={() => setKind(a)} />
        ))}
      </View>
      <ThemedText type="smallBold">Options</ThemedText>
      <View style={styles.chips}>
        {OPTION_ORDER.map((o) => (
          <Chip key={o} label={VENUE_OPTIONS[o]} selected={options.includes(o)} onPress={() => toggle(o)} />
        ))}
      </View>
      <Button label={venue ? 'Enregistrer' : 'Ajouter le lieu'} disabled={!valid} loading={busy} onPress={submit} />
      {venue && <Button label="Abandonner la modification" variant="light" onPress={onCancel} />}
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
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    row: { flexDirection: 'row', gap: 12 },
    flex: { flex: 1 },
    muted: { color: P.muted },
    error: { color: P.erreur },
  });

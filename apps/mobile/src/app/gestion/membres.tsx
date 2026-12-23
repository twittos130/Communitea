import { COUNTRIES } from '@akinza/shared';
import { Redirect, Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { VerifiedBadge } from '@/components/ui/verified-badge';
import { MaxContentWidth, Radius, Spacing, Typo, type PaletteCouleurs } from '@/constants/theme';
import { useAdminGuard } from '@/hooks/use-admin-guard';
import { usePalette } from '@/hooks/use-palette';
import { useStyles } from '@/hooks/use-styles';
import { MEMBER_DELETE_REFUSED, deleteMember, listMembers, setSuspended, type AdminMember } from '@/lib/gestion';

const COUNTRY_LABEL = new Map(COUNTRIES.map((c) => [c.code, c.label]));

/** Membres : consulter, suspendre, supprimer. Jamais de religion ni d'orientation ici. */
export default function ManageMembersScreen() {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const { allowed, signedOut } = useAdminGuard();
  const [search, setSearch] = useState('');
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const load = useCallback(async (q: string) => {
    try {
      setMembers(await listMembers(q));
    } catch (e) {
      setMessage({ text: (e as Error).message, error: true });
    }
  }, []);

  useEffect(() => {
    if (!allowed) return;
    const t = setTimeout(() => load(search), 300);
    return () => clearTimeout(t);
  }, [allowed, search, load]);

  if (signedOut) return <Redirect href="/" />;
  if (allowed === false) return <Redirect href="/accueil" />;

  const run = async (id: string, action: () => Promise<string>) => {
    setBusy(id);
    setConfirming(null);
    try {
      setMessage({ text: await action(), error: false });
      await load(search);
    } catch (e) {
      setMessage({ text: (e as Error).message, error: true });
    } finally {
      setBusy(null);
    }
  };

  const toggleSuspension = (m: AdminMember) =>
    run(m.id, async () => {
      await setSuspended(m.id, !m.suspended);
      return m.suspended
        ? `${m.firstName} peut de nouveau réserver.`
        : `${m.firstName} est suspendu·e : ses réservations à venir sont libérées.`;
    });

  const remove = (m: AdminMember) => {
    if (confirming !== m.id) {
      setConfirming(m.id);
      return;
    }
    run(m.id, async () => {
      const result = await deleteMember(m.id);
      if (!result.ok) throw new Error(MEMBER_DELETE_REFUSED[result.reason]);
      return `Le compte de ${m.firstName} et toutes ses données sont supprimés.`;
    });
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: '' }} />
      <ThemedText type="subtitle">Membres</ThemedText>
      <TextField label="Rechercher" placeholder="Prénom" value={search} onChangeText={setSearch} autoCorrect={false} />

      {message && (
        <ThemedText type="small" style={message.error ? styles.error : styles.muted} accessibilityRole="alert">
          {message.text}
        </ThemedText>
      )}

      {allowed && (
        <ThemedText type="small" style={styles.muted}>
          {members.length} {members.length > 1 ? 'membres' : 'membre'}
          {members.length >= 200 ? ' (les 200 plus récents)' : ''}
        </ThemedText>
      )}

      {members.map((m) => (
        <View key={m.id} style={[styles.card, { backgroundColor: m.suspended ? P.brume : P.blanc }]}>
          <View style={styles.head}>
            <ThemedText style={styles.title}>{m.firstName}</ThemedText>
            {m.verified && <VerifiedBadge size={18} />}
            {m.admin && <ThemedText type="eyebrow">Admin</ThemedText>}
          </View>
          <ThemedText type="small">
            {m.gender === 'femme' ? 'Femme' : 'Homme'} · {m.age} ans
            {m.originCountry ? ` · ${COUNTRY_LABEL.get(m.originCountry) ?? m.originCountry}` : ''}
          </ThemedText>
          <ThemedText type="small" style={styles.muted}>
            Inscrit·e le {new Date(m.createdAt).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' })} · {m.outings}{' '}
            {m.outings > 1 ? 'sorties' : 'sortie'}
            {m.subscribed ? ' · abonné·e' : ''}
          </ThemedText>
          {m.reports > 0 && (
            <ThemedText type="small" style={styles.warning}>
              {m.reports} {m.reports > 1 ? 'signalements' : 'signalement'}
            </ThemedText>
          )}
          {m.suspended && (
            <ThemedText type="small" style={styles.warning}>
              Compte suspendu
            </ThemedText>
          )}
          {!m.admin && (
            <View style={styles.row}>
              <View style={styles.flex}>
                <Button
                  label={m.suspended ? 'Rétablir' : 'Suspendre'}
                  variant="secondary"
                  loading={busy === m.id}
                  onPress={() => toggleSuspension(m)}
                />
              </View>
              <View style={styles.flex}>
                <Button label={confirming === m.id ? 'Confirmer' : 'Supprimer'} variant="light" disabled={busy === m.id} onPress={() => remove(m)} />
              </View>
            </View>
          )}
          {confirming === m.id && (
            <ThemedText type="small" style={styles.warning}>
              Le compte et toutes ses données seront définitivement supprimés. Touchez « Confirmer ».
            </ThemedText>
          )}
        </View>
      ))}
    </ScrollView>
  );
}

const makeStyles = (P: PaletteCouleurs) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: P.craie },
    content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: 12, paddingBottom: Spacing.five },
    card: { borderRadius: Radius.card, padding: 18, gap: 6 },
    head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    title: { fontFamily: Typo.displayBold, fontSize: 18 },
    row: { flexDirection: 'row', gap: 12, marginTop: 6 },
    flex: { flex: 1 },
    muted: { color: P.muted },
    warning: { color: P.bordeaux },
    error: { color: P.erreur },
  });

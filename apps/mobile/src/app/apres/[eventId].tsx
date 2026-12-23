import { ACTIVITIES, COUNTRIES } from '@akinza/shared';
import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Avatar } from '@/components/table/avatar';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { TextField } from '@/components/ui/text-field';
import { MaxContentWidth, Radius, Spacing, Typo, type PaletteCouleurs } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { useStyles } from '@/hooks/use-styles';
import {
  REPORT_REASONS,
  getPastCompanions,
  reportMember,
  submitFeedback,
  type PastCompanion,
  type ReportReason,
} from '@/lib/after';
import { useSession, useUserId } from '@/providers/session';

const COUNTRY_LABEL = new Map(COUNTRIES.map((c) => [c.code, c.label]));

/** « Qui aimeriez-vous revoir ? » : choix secret, révélé seulement s'il est réciproque. */
export default function AfterOutingScreen() {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const { eventId, activite } = useLocalSearchParams<{ eventId: string; activite?: string }>();
  const { loading: sessionLoading } = useSession();
  const userId = useUserId();
  const [companions, setCompanions] = useState<PastCompanion[] | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [reporting, setReporting] = useState<PastCompanion | null>(null);
  const [mutual, setMutual] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId || !eventId) return;
    getPastCompanions(eventId).then(
      (c) => {
        setCompanions(c);
        setChosen(new Set(c.filter((x) => x.wantsToSeeAgain).map((x) => x.userId)));
      },
      (e: Error) => setError(e.message),
    );
  }, [userId, eventId]);

  if (!sessionLoading && !userId) return <Redirect href="/" />;

  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setChosen(next);
  };

  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      setMutual(await submitFeedback(eventId!, [...chosen]));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const activityLabel = activite && activite in ACTIVITIES ? ACTIVITIES[activite as keyof typeof ACTIVITIES].toLowerCase() : 'sortie';

  if (mutual) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Stack.Screen options={{ title: '' }} />
        <View style={[styles.card, { backgroundColor: P.citronPale }]}>
          <ThemedText type="eyebrow">Merci</ThemedText>
          {mutual.length > 0 ? (
            <>
              <ThemedText type="heading">C’est réciproque !</ThemedText>
              <ThemedText>
                {joinNames(mutual)} {mutual.length > 1 ? 'aimeraient' : 'aimerait'} aussi vous revoir. Nous ferons notre
                possible pour vous réunir à une prochaine table.
              </ThemedText>
            </>
          ) : (
            <>
              <ThemedText type="heading">C’est noté</ThemedText>
              <ThemedText>
                Vos choix restent secrets. Si l’envie est réciproque, vous le découvrirez dans votre cercle.
              </ThemedText>
            </>
          )}
        </View>
        <Button label="Voir mon cercle" variant="secondary" onPress={() => router.replace('/cercle')} />
        <Button label="Retour à l’accueil" variant="light" onPress={() => router.replace('/accueil')} />
      </ScrollView>
    );
  }

  if (reporting) {
    return <ReportForm eventId={eventId!} person={reporting} onDone={() => {
      setCompanions((c) => c?.filter((x) => x.userId !== reporting.userId) ?? null);
      setChosen((s) => { const n = new Set(s); n.delete(reporting.userId); return n; });
      setReporting(null);
    }} onCancel={() => setReporting(null)} />;
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: '' }} />
      <ThemedText type="subtitle">Qui aimeriez-vous revoir ?</ThemedText>
      <ThemedText type="small" style={styles.muted}>
        Après ce {activityLabel}, touchez les personnes que vous aimeriez retrouver. Votre choix reste secret : il n’est
        révélé que s’il est réciproque.
      </ThemedText>

      {companions?.map((c) => {
        const on = chosen.has(c.userId);
        return (
          <View key={c.userId} style={[styles.person, on && styles.personOn]}>
            <Pressable
              style={styles.personMain}
              onPress={() => toggle(c.userId)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`J’aimerais revoir ${c.firstName}`}
            >
              <Avatar size={44} initial={c.firstName.charAt(0)} background={on ? P.bordeaux : P.brume} color={on ? P.blanc : P.encre} />
              <View style={styles.flex}>
                <ThemedText style={styles.name}>{c.firstName}</ThemedText>
                {c.originCountry && (
                  <ThemedText type="small" style={styles.muted}>
                    {COUNTRY_LABEL.get(c.originCountry) ?? c.originCountry}
                  </ThemedText>
                )}
              </View>
              <View style={[styles.check, on && styles.checkOn]}>
                <ThemedText style={[styles.checkText, on && { color: P.blanc }]}>{on ? '♥' : '♡'}</ThemedText>
              </View>
            </Pressable>
            <Pressable onPress={() => setReporting(c)} accessibilityRole="button" hitSlop={8}>
              <ThemedText type="small" style={styles.report}>
                Signaler
              </ThemedText>
            </Pressable>
          </View>
        );
      })}

      {companions && companions.length === 0 && (
        <ThemedText type="small" style={styles.muted}>
          Aucun convive à afficher pour cette sortie.
        </ThemedText>
      )}

      <Button label={chosen.size > 0 ? 'Envoyer mes choix' : 'Personne cette fois'} loading={busy} onPress={send} />

      {error && (
        <ThemedText type="small" style={styles.error} accessibilityRole="alert">
          {error}
        </ThemedText>
      )}
    </ScrollView>
  );
}

function ReportForm({
  eventId,
  person,
  onDone,
  onCancel,
}: {
  eventId: string;
  person: PastCompanion;
  onDone: () => void;
  onCancel: () => void;
}) {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!reason) return;
    setBusy(true);
    setError(null);
    try {
      await reportMember(eventId, person.userId, reason, details);
      setSent(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: '' }} />
      {sent ? (
        <>
          <View style={[styles.card, { backgroundColor: P.rose }]}>
            <ThemedText type="heading">Merci de nous l’avoir dit</ThemedText>
            <ThemedText>
              {person.firstName} ne sera plus jamais à votre table. Notre équipe lit chaque signalement et reviendra vers
              vous si besoin.
            </ThemedText>
          </View>
          <Button label="Continuer" onPress={onDone} />
        </>
      ) : (
        <>
          <ThemedText type="subtitle">Signaler {person.firstName}</ThemedText>
          <ThemedText type="small" style={styles.muted}>
            Votre signalement est confidentiel : {person.firstName} n’en saura rien. Vous ne serez plus jamais à la même
            table.
          </ThemedText>
          <View style={styles.chips}>
            {(Object.keys(REPORT_REASONS) as ReportReason[]).map((r) => (
              <Chip key={r} label={REPORT_REASONS[r]} selected={reason === r} onPress={() => setReason(r)} />
            ))}
          </View>
          <TextField
            label="Ce qui s’est passé (facultatif)"
            value={details}
            onChangeText={setDetails}
            multiline
            maxLength={1000}
            style={styles.textarea}
          />
          <Button label="Envoyer le signalement" disabled={!reason} loading={busy} onPress={send} />
          <Button label="Annuler" variant="light" onPress={onCancel} />
          {error && (
            <ThemedText type="small" style={styles.error} accessibilityRole="alert">
              {error}
            </ThemedText>
          )}
        </>
      )}
    </ScrollView>
  );
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`;
}

const makeStyles = (P: PaletteCouleurs) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: P.craie },
    content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: 12, paddingBottom: Spacing.five },
    muted: { color: P.muted },
    card: { borderRadius: Radius.card, padding: 18, gap: 10 },
    person: { backgroundColor: P.blanc, borderRadius: Radius.tile, padding: 12, gap: 6, borderWidth: 2, borderColor: 'transparent' },
    personOn: { borderColor: P.bordeaux },
    personMain: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    flex: { flex: 1 },
    name: { fontFamily: Typo.displayBold, fontSize: 17 },
    check: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: P.creme },
    checkOn: { backgroundColor: P.bordeaux },
    checkText: { fontSize: 20, lineHeight: 24, color: P.bordeaux },
    report: { color: P.muted, textDecorationLine: 'underline', alignSelf: 'flex-end' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    textarea: { minHeight: 96, textAlignVertical: 'top' },
    error: { color: P.erreur },
  });

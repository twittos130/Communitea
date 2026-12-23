import { ACTIVITIES, ACTIVITY_SHORT, SUBSCRIPTION_PRICE_LABEL, countdownLabel, type ActivityType } from '@akinza/shared';
import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Logo } from '@/components/brand/logo';
import { ThemedText } from '@/components/themed-text';
import { Avatar } from '@/components/table/avatar';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Radius, Spacing, Typo, type PaletteCouleurs } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { usePalette } from '@/hooks/use-palette';
import { useStyles } from '@/hooks/use-styles';
import { formatDayAndHour, greeting } from '@/lib/format';
import { isAdmin } from '@/lib/admin';
import { getPendingFeedback, type PendingFeedback } from '@/lib/after';
import { forgetMember } from '@/lib/known-member';
import { registerForPush } from '@/lib/notifications';
import { getVerification, type VerificationState } from '@/lib/verification';
import { VerifiedBadge } from '@/components/ui/verified-badge';
import { getHomeSummary, getNextOuting, type HomeSummary, type Outing } from '@/lib/outings';
import { useSession, useUserId } from '@/providers/session';

const ACTIVITY_ORDER: ActivityType[] = ['diner', 'verre-cafe', 'sport', 'celebration'];
/** Teinte de chaque activité, dans la palette du mode en cours. */
const activityTint = (P: PaletteCouleurs): Record<ActivityType, string> => ({
  diner: P.citronPale,
  'verre-cafe': P.rose,
  sport: P.brume,
  celebration: P.creme,
});

export default function HomeScreen() {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const tint = activityTint(P);
  const { loading: sessionLoading } = useSession();
  const userId = useUserId();
  const now = useNow();
  const [summary, setSummary] = useState<HomeSummary | null>(null);
  const [outing, setOuting] = useState<Outing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [feedback, setFeedback] = useState<PendingFeedback | null>(null);
  const [verification, setVerification] = useState<VerificationState | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const [s, o, f, v] = await Promise.all([
        getHomeSummary(userId),
        getNextOuting(userId),
        getPendingFeedback(),
        getVerification(),
      ]);
      if (!s.profileExists) {
        // Profil supprimé ou inscription inachevée : retour à l'écran de bienvenue, qui propose la suite.
        forgetMember();
        router.replace('/');
        return;
      }
      setSummary(s);
      setOuting(o);
      setFeedback(f);
      setVerification(v);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!userId) return;
    isAdmin().then(setAdmin);
    // Sans rien demander : met à jour l'appareil si les notifications sont déjà autorisées.
    registerForPush({ ask: false });
  }, [userId]);

  if (!sessionLoading && !userId) return <Redirect href="/" />;

  const firstName = summary?.firstName ?? '';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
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
        <View style={styles.header}>
          <Logo size={30} />
          <Pressable onPress={() => router.push('/profil')} accessibilityRole="button" accessibilityLabel="Mon profil">
            <Avatar size={36} initial={firstName.charAt(0) || null} background={P.brume} color={P.encre} />
            {verification?.state === 'verifie' && (
              <View style={styles.headerBadge}>
                <VerifiedBadge size={16} />
              </View>
            )}
          </Pressable>
        </View>

        <ThemedText type="subtitle" style={styles.hello}>
          {greeting(now)}
          {firstName ? ` ${firstName}` : ''}
        </ThemedText>

        <View style={styles.stories} accessibilityRole="list">
          {ACTIVITY_ORDER.map((a) => {
            const open = summary?.openActivities.includes(a) ?? false;
            return (
              <Pressable
                key={a}
                style={styles.story}
                accessibilityRole="button"
                accessibilityLabel={`${ACTIVITIES[a]}${open ? ', sorties cette semaine' : ''}`}
                onPress={() => router.push({ pathname: '/sorties', params: { activite: a } })}
              >
                <View style={[styles.storyRing, { borderColor: open ? P.bordeaux : 'transparent' }]}>
                  <View style={[styles.storyDot, { backgroundColor: tint[a] }]} />
                </View>
                <ThemedText type="small" style={[styles.storyLabel, !open && styles.muted]}>
                  {ACTIVITY_SHORT[a]}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>

        {feedback && (
          <View style={[styles.card, { backgroundColor: P.encre }]}>
            <ThemedText type="eyebrow" style={styles.onDark}>
              Votre {ACTIVITY_SHORT[feedback.activity].toLowerCase()} de {formatDayAndHour(feedback.startsAt).split(',')[0]}
            </ThemedText>
            <ThemedText type="heading" style={styles.onDark}>
              Qui aimeriez-vous revoir ?
            </ThemedText>
            <Button
              label="Donner mon avis"
              variant="light"
              onPress={() =>
                router.push({ pathname: '/apres/[eventId]', params: { eventId: feedback.eventId, activite: feedback.activity } })
              }
            />
          </View>
        )}

        {outing ? (
          <View style={[styles.card, { backgroundColor: P.citronPale }]}>
            <View style={styles.cardTop}>
              <ThemedText type="eyebrow">Prochaine sortie</ThemedText>
              <View style={styles.pill}>
                <ThemedText style={styles.pillText}>{countdownLabel(outing.startsAt, now)}</ThemedText>
              </View>
            </View>
            <View style={styles.cardMiddle}>
              <View style={styles.flex}>
                <ThemedText type="heading">
                  {ACTIVITIES[outing.activity]}
                  {'\n'}
                  {formatDayAndHour(outing.startsAt)}
                </ThemedText>
                {outing.status !== 'unplaced' && (
                  <ThemedText type="small" style={styles.place}>
                    {outing.venue ? outing.venue.name : 'Lieu dévoilé la veille'}
                  </ThemedText>
                )}
              </View>
              <MiniTable />
            </View>
            {outing.status === 'unplaced' ? (
              <ThemedText type="small" style={styles.place}>
                Nous n’avons pas pu réunir une table pour cette sortie. Nous en sommes désolés et espérons vous
                retrouver à la prochaine.
              </ThemedText>
            ) : outing.status === 'placed' ? (
              <Button
                label="Voir ma table"
                variant="light"
                onPress={() => router.push({ pathname: '/table/[eventId]', params: { eventId: outing.eventId } })}
              />
            ) : (
              <ThemedText type="small" style={styles.forming}>
                Votre table se forme : vous la découvrirez la veille de la sortie.
              </ThemedText>
            )}
          </View>
        ) : summary === null ? (
          // Pas encore de réponse : ne pas annoncer « Aucune sortie » à quelqu'un qui en a une.
          <View style={[styles.card, styles.cardLoading, { backgroundColor: P.citronPale }]}>
            <ThemedText type="eyebrow">Prochaine sortie</ThemedText>
            {!error && <ActivityIndicator color={P.encre} />}
          </View>
        ) : (
          <View style={[styles.card, { backgroundColor: P.citronPale }]}>
            <ThemedText type="eyebrow">Prochaine sortie</ThemedText>
            <ThemedText type="heading">Aucune sortie prévue</ThemedText>
            <ThemedText type="small" style={styles.place}>
              Choisissez une date : nous formons votre table de six et vous la dévoilons petit à petit.
            </ThemedText>
            <Button label="Choisir une sortie" variant="light" onPress={() => router.push('/sorties')} />
          </View>
        )}

        <View style={styles.grid}>
          <Pressable
            style={[styles.tile, { backgroundColor: P.rose }]}
            accessibilityRole="button"
            onPress={() => router.push('/cercle')}
          >
            <ThemedText type="eyebrow">Mon cercle</ThemedText>
            <ThemedText style={styles.tileValue}>{summary?.peopleMet ?? '–'}</ThemedText>
            <ThemedText type="small" style={styles.muted}>
              {(summary?.peopleMet ?? 0) > 1 ? 'personnes rencontrées' : 'personne rencontrée'}
            </ThemedText>
          </Pressable>
          <Pressable
            style={[styles.tile, { backgroundColor: P.blanc }]}
            accessibilityRole="button"
            onPress={() => router.push('/abonnement')}
          >
            <ThemedText type="eyebrow">{summary?.freeTrialAvailable ? 'Offert' : 'Abonnement'}</ThemedText>
            <ThemedText style={styles.tileText}>
              {summary?.freeTrialAvailable ? 'Votre 1re sortie est pour nous' : `Sorties illimitées, ${SUBSCRIPTION_PRICE_LABEL}`}
            </ThemedText>
          </Pressable>
        </View>

        {(verification?.state === 'aucune' || verification?.state === 'refuse') && (
          <Pressable style={styles.verify} onPress={() => router.push('/verification')} accessibilityRole="button">
            <VerifiedBadge size={28} />
            <View style={styles.flex}>
              <ThemedText type="smallBold">Faites vérifier votre profil</ThemedText>
              <ThemedText type="small" style={styles.muted}>
                Un selfie, relu par notre équipe : vos convives verront le badge.
              </ThemedText>
            </View>
          </Pressable>
        )}

        {outing && <Button label="Réserver une autre sortie" variant="secondary" onPress={() => router.push('/sorties')} />}

        {admin && <Button label="Espace admin" variant="secondary" onPress={() => router.push('/admin')} />}

        <Pressable onPress={() => router.push('/reglages')} accessibilityRole="button" style={styles.settings}>
          <ThemedText type="link" style={styles.muted}>
            Réglages
          </ThemedText>
        </Pressable>

        {error && (
          <ThemedText type="small" style={styles.error} accessibilityRole="alert">
            {error}
          </ThemedText>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Petite table de six : le point bordeaux, c'est vous. */
function MiniTable() {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const pts = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = ((-90 + i * 60) * Math.PI) / 180;
    return { left: 25 + 22 * Math.cos(a) - 7, top: 25 + 22 * Math.sin(a) - 7, me: i === 0 };
  });
  return (
    <View style={styles.mini} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.miniPlate, { backgroundColor: P.blanc }]} />
      {pts.map((p, i) => (
        <View key={i} style={[styles.miniSeat, { left: p.left, top: p.top, backgroundColor: p.me ? P.bordeaux : P.blanc }]} />
      ))}
    </View>
  );
}

const makeStyles = (P: PaletteCouleurs) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: P.craie },
    content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: 12, paddingBottom: Spacing.five },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.one },
    hello: { paddingHorizontal: Spacing.one, marginTop: Spacing.two },
    stories: { flexDirection: 'row', gap: 14, paddingHorizontal: Spacing.one, paddingVertical: Spacing.one },
    story: { alignItems: 'center', gap: 6 },
    storyRing: { width: 62, height: 62, borderRadius: 31, borderWidth: 2.5, padding: 3 },
    storyDot: { flex: 1, borderRadius: 31 },
    storyLabel: { fontSize: 12 },
    card: { borderRadius: Radius.card, padding: 18, gap: 14 },
    cardLoading: { minHeight: 150 },
    cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    cardMiddle: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
    flex: { flex: 1, gap: 8 },
    pill: { backgroundColor: P.encre, borderRadius: Radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
    pillText: { color: P.blanc, fontFamily: Typo.bold, fontSize: 12, lineHeight: 16 },
    place: { color: P.encre },
    forming: { color: P.muted },
    grid: { flexDirection: 'row', gap: 12 },
    tile: { flex: 1, borderRadius: Radius.card, padding: 16, gap: 6, minHeight: 116 },
    tileValue: { fontFamily: Typo.display, fontSize: 30, lineHeight: 34 },
    tileText: { fontFamily: Typo.displayBold, fontSize: 16, lineHeight: 20, marginTop: 'auto' },
    muted: { color: P.muted },
    onDark: { color: P.blanc },
    headerBadge: { position: 'absolute', right: -4, bottom: -4 },
    verify: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: P.blanc, borderRadius: Radius.card, padding: 16 },
    error: { color: P.erreur },
    settings: { alignSelf: 'center', paddingHorizontal: Spacing.three },
    mini: { width: 50, height: 50 },
    miniPlate: { position: 'absolute', left: 13, top: 13, width: 24, height: 24, borderRadius: 12, opacity: 0.6 },
    miniSeat: { position: 'absolute', width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: P.citronPale },
  });

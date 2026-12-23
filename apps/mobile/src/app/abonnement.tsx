import { SUBSCRIPTION_PRICE_LABEL } from '@akinza/shared';
import { Redirect, router, Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Radius, Spacing, Typo, type PaletteCouleurs } from '@/constants/theme';
import { useOnReturn } from '@/hooks/use-on-return';
import { usePalette } from '@/hooks/use-palette';
import { useStyles } from '@/hooks/use-styles';
import { getBookingRights, getSubscription, openCheckout, openPortal, type BookingRights, type Subscription } from '@/lib/bookings';
import { useSession, useUserId } from '@/providers/session';

const longDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });

const PERKS = [
  'Toutes les sorties : dîners, cafés, sport et célébrations',
  'Une table de six, formée pour vous à chaque sortie',
  'Sans engagement : résiliable à tout moment, en deux clics',
];

export default function SubscriptionScreen() {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const { loading: sessionLoading } = useSession();
  const userId = useUserId();
  const [rights, setRights] = useState<BookingRights | null>(null);
  const [sub, setSub] = useState<Subscription | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      const [r, s] = await Promise.all([getBookingRights(), getSubscription(userId)]);
      setRights(r);
      setSub(s);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);
  useOnReturn(load);

  if (!sessionLoading && !userId) return <Redirect href="/" />;

  const go = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const subscribed = rights === 'abonne';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: '' }} />
      <ThemedText type="subtitle">Abonnement</ThemedText>

      <View style={[styles.card, { backgroundColor: subscribed ? P.rose : P.citronPale }]}>
        <ThemedText type="eyebrow">{subscribed ? 'Votre abonnement' : 'Akinza illimité'}</ThemedText>
        <ThemedText style={styles.price}>{SUBSCRIPTION_PRICE_LABEL}</ThemedText>
        {subscribed && sub?.currentPeriodEnd && (
          <ThemedText type="small">
            {sub.cancelAtPeriodEnd
              ? `Résilié : vos sorties restent ouvertes jusqu’au ${longDate.format(sub.currentPeriodEnd)}.`
              : `Prochain renouvellement le ${longDate.format(sub.currentPeriodEnd)}.`}
          </ThemedText>
        )}
        {!subscribed && rights === 'offert' && (
          <ThemedText type="small">Votre 1re sortie est offerte : vous pouvez réserver sans vous abonner.</ThemedText>
        )}
        <View style={styles.perks}>
          {PERKS.map((p) => (
            <View key={p} style={styles.perk}>
              <View style={styles.dot} />
              <ThemedText type="small" style={styles.flex}>
                {p}
              </ThemedText>
            </View>
          ))}
        </View>
        {subscribed ? (
          <Button label="Gérer ou résilier" variant="light" loading={busy} onPress={() => go(openPortal)} />
        ) : (
          <Button label="S’abonner" loading={busy} onPress={() => go(openCheckout)} />
        )}
      </View>

      <ThemedText type="small" style={styles.muted}>
        Paiement sécurisé par Stripe : carte bancaire, Apple Pay ou Google Pay. Akinza ne voit jamais votre numéro de carte.
      </ThemedText>
      {subscribed && <Button label="Choisir une sortie" variant="secondary" onPress={() => router.push('/sorties')} />}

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
    content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: 14, paddingBottom: Spacing.five },
    card: { borderRadius: Radius.card, padding: 18, gap: 12 },
    price: { fontFamily: Typo.display, fontSize: 30, lineHeight: 34 },
    perks: { gap: 8, marginVertical: 4 },
    perk: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: P.bordeaux, marginTop: 6 },
    flex: { flex: 1 },
    muted: { color: P.muted },
    error: { color: P.erreur },
  });

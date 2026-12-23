import * as ImagePicker from 'expo-image-picker';
import { Redirect, router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { VerifiedBadge } from '@/components/ui/verified-badge';
import { MaxContentWidth, Radius, Spacing, Typo, type PaletteCouleurs } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { useStyles } from '@/hooks/use-styles';
import {
  GESTURES,
  REJECT_REASONS,
  getVerification,
  randomGesture,
  submitSelfie,
  type VerificationState,
} from '@/lib/verification';
import { useSession, useUserId } from '@/providers/session';

/** Vérifier son profil : un selfie avec un geste, relu par l'équipe, puis supprimé. */
export default function VerificationScreen() {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const { loading: sessionLoading } = useSession();
  const userId = useUserId();
  const [state, setState] = useState<VerificationState | null>(null);
  const [gesture, setGesture] = useState(randomGesture);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userId) getVerification().then(setState, (e: Error) => setError(e.message));
  }, [userId]);

  if (!sessionLoading && !userId) return <Redirect href="/" />;

  const takeSelfie = async () => {
    setError(null);
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setError('Autorisez l’appareil photo dans les réglages de votre téléphone pour prendre le selfie.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      cameraType: ImagePicker.CameraType.front,
      quality: 0.6,
      allowsEditing: false,
      exif: false,
    });
    if (result.canceled || !result.assets[0]) return;

    setBusy(true);
    try {
      await submitSelfie(userId!, result.assets[0].uri, result.assets[0].mimeType, gesture);
      setState({ state: 'en-attente' });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: '' }} />
      <ThemedText type="subtitle">Profil vérifié</ThemedText>

      {state?.state === 'verifie' && (
        <View style={[styles.card, { backgroundColor: P.rose }]}>
          <VerifiedBadge size={32} />
          <ThemedText type="heading">Votre profil est vérifié</ThemedText>
          <ThemedText type="small">Vos convives voient le badge à côté de votre place. Merci pour la confiance.</ThemedText>
          <Button label="Retour à l’accueil" variant="light" onPress={() => router.replace('/accueil')} />
        </View>
      )}

      {state?.state === 'en-attente' && (
        <View style={[styles.card, { backgroundColor: P.citronPale }]}>
          <ThemedText type="heading">Merci, c’est envoyé</ThemedText>
          <ThemedText type="small">
            Notre équipe regarde votre selfie, en général sous 24 h. Il est supprimé dès la vérification faite.
          </ThemedText>
          <Button label="Retour à l’accueil" variant="light" onPress={() => router.replace('/accueil')} />
        </View>
      )}

      {(state?.state === 'aucune' || state?.state === 'refuse') && (
        <>
          <ThemedText type="small" style={styles.muted}>
            Le badge « profil vérifié » rassure vos convives : il montre qu’une vraie personne se cache derrière chaque
            prénom.
          </ThemedText>

          {state.state === 'refuse' && (
            <View style={styles.notice}>
              <ThemedText type="smallBold">La dernière vérification n’a pas abouti</ThemedText>
              <ThemedText type="small">{state.reason ? REJECT_REASONS[state.reason] : REJECT_REASONS.photo} Vous pouvez réessayer.</ThemedText>
            </View>
          )}

          <View style={[styles.card, { backgroundColor: P.encre }]}>
            <ThemedText type="eyebrow" style={styles.onDark}>
              Votre geste
            </ThemedText>
            <ThemedText style={styles.gesture}>{GESTURES[gesture]}</ThemedText>
            <ThemedText type="small" style={styles.onDarkMuted}>
              Prenez un selfie en faisant ce geste, le visage bien visible.
            </ThemedText>
            <Button label="Prendre mon selfie" variant="light" loading={busy} onPress={takeSelfie} />
            <Pressable onPress={() => setGesture(randomGesture())} accessibilityRole="button" style={styles.other}>
              <ThemedText type="smallBold" style={styles.onDarkMuted}>
                Un autre geste
              </ThemedText>
            </Pressable>
          </View>

          <View style={styles.points}>
            {[
              'Seule notre équipe voit la photo, jamais les autres membres.',
              'Elle est supprimée dès la vérification faite.',
              'Aucune reconnaissance faciale automatique : une personne regarde, c’est tout.',
            ].map((p) => (
              <View key={p} style={styles.point}>
                <View style={styles.dot} />
                <ThemedText type="small" style={styles.flex}>
                  {p}
                </ThemedText>
              </View>
            ))}
          </View>
        </>
      )}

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
    muted: { color: P.muted },
    card: { borderRadius: Radius.card, padding: 18, gap: 12 },
    notice: { backgroundColor: P.blanc, borderRadius: Radius.tile, padding: 14, gap: 4, borderWidth: 1, borderColor: P.bordeaux },
    onDark: { color: P.blanc },
    onDarkMuted: { color: P.citronPale },
    gesture: { color: P.blanc, fontFamily: Typo.display, fontSize: 26, lineHeight: 30 },
    other: { alignSelf: 'center', padding: 6 },
    points: { gap: 8 },
    point: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: P.bordeaux, marginTop: 6 },
    flex: { flex: 1 },
    error: { color: P.erreur },
  });

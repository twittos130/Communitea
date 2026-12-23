import { ACTIVITIES, COUNTRIES, LANGUAGES, REGIONS, getReligion, religionPath } from '@akinza/shared';
import { Redirect, Stack, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { SignOutButton } from '@/components/sign-out-button';
import { ThemedText } from '@/components/themed-text';
import { Avatar } from '@/components/table/avatar';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { VerifiedBadge } from '@/components/ui/verified-badge';
import { MaxContentWidth, Radius, Spacing, Typo, type PaletteCouleurs } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';
import { useStyles } from '@/hooks/use-styles';
import { deleteMyAccount, getMyProfile, updateFirstName, withdrawConsent, type MyProfile } from '@/lib/profile';
import { useSession, useUserId } from '@/providers/session';

const COUNTRY_LABEL = new Map(COUNTRIES.map((c) => [c.code, c.label]));
const REGION_LABEL = new Map(REGIONS.map((r) => [r.id, r.label]));

type EditableStep = 'origine' | 'religion' | 'orientation' | 'preferences';

/** « Mon profil » : voir et modifier ses informations, retirer un consentement, supprimer son compte. */
export default function ProfileScreen() {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  const { loading: sessionLoading } = useSession();
  const userId = useUserId();
  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [firstName, setFirstName] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'religion' | 'orientation' | 'compte' | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const load = useCallback(async () => {
    try {
      const p = await getMyProfile();
      setProfile(p);
      if (p) setFirstName(p.firstName);
    } catch (e) {
      setMessage({ text: (e as Error).message, error: true });
    }
  }, []);

  // Rechargé à chaque retour sur l'écran (après une modification).
  useFocusEffect(
    useCallback(() => {
      if (userId) load();
    }, [userId, load]),
  );

  if (!sessionLoading && !userId) return <Redirect href="/" />;

  const act = async (key: string, action: () => Promise<string | null>) => {
    setBusy(key);
    setMessage(null);
    try {
      const text = await action();
      if (text) setMessage({ text, error: false });
      await load();
    } catch (e) {
      setMessage({ text: (e as Error).message, error: true });
    } finally {
      setBusy(null);
    }
  };

  const edit = (step: EditableStep) => router.push({ pathname: `/inscription/${step}`, params: { modifier: '1' } });

  const withdraw = (kind: 'religion' | 'orientation') => {
    if (confirm !== kind) {
      setConfirm(kind);
      return;
    }
    setConfirm(null);
    act(kind, async () => {
      await withdrawConsent(kind);
      return kind === 'religion'
        ? 'Consentement retiré : votre religion est effacée. Vous ne pouvez plus réserver de table par religion.'
        : 'Consentement retiré : vous êtes de nouveau dans les tables générales.';
    });
  };

  const removeAccount = () => {
    if (confirm !== 'compte') {
      setConfirm('compte');
      return;
    }
    setConfirm(null);
    act('compte', async () => {
      const result = await deleteMyAccount(userId!);
      if (!result.ok) {
        throw new Error('Votre abonnement est encore actif : résiliez-le d’abord depuis l’écran Abonnement.');
      }
      router.replace('/');
      return null;
    });
  };

  if (!profile) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Stack.Screen options={{ title: '' }} />
        <ThemedText type="subtitle">Mon profil</ThemedText>
        {message && <ThemedText type="small" style={styles.error}>{message.text}</ThemedText>}
      </ScrollView>
    );
  }

  const age = Math.floor((Date.now() - new Date(profile.birthDate).getTime()) / (365.25 * 24 * 3600_000));
  const countries = [profile.originCountry, profile.secondOriginCountry]
    .filter((c): c is string => !!c)
    .map((c) => COUNTRY_LABEL.get(c) ?? c);
  const religion = profile.religionId ? religionPath(profile.religionId).map((r) => r.label).join(' › ') : null;
  const hasReligionConsent = profile.consents.includes('religion');
  const hasOrientationConsent = profile.consents.includes('orientation');
  const nameChanged = firstName.trim().length > 1 && firstName.trim() !== profile.firstName;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: '' }} />

      <View style={styles.header}>
        <Avatar size={64} initial={profile.firstName.charAt(0)} background={P.rose} color={P.encre} />
        <View style={styles.flex}>
          <View style={styles.nameRow}>
            <ThemedText type="subtitle">{profile.firstName}</ThemedText>
            {profile.verified && <VerifiedBadge size={20} />}
          </View>
          <ThemedText type="small" style={styles.muted}>
            {profile.gender === 'femme' ? 'Femme' : 'Homme'} · {age} ans · Paris
          </ThemedText>
        </View>
      </View>

      {profile.suspended && (
        <View style={[styles.card, { backgroundColor: P.brume }]}>
          <ThemedText type="smallBold">Votre compte est suspendu</ThemedText>
          <ThemedText type="small">Vous ne pouvez pas réserver pour le moment. Écrivez-nous pour en savoir plus.</ThemedText>
        </View>
      )}

      {!profile.verified && (
        <Pressable style={[styles.card, { backgroundColor: P.citronPale }]} onPress={() => router.push('/verification')} accessibilityRole="button">
          <ThemedText type="smallBold">Faites vérifier votre profil</ThemedText>
          <ThemedText type="small">Un selfie suffit, et le badge rassure les autres convives.</ThemedText>
        </Pressable>
      )}

      {/* Identité */}
      <View style={[styles.card, { backgroundColor: P.blanc }]}>
        <ThemedText type="eyebrow">Identité</ThemedText>
        <TextField label="Prénom" value={firstName} onChangeText={setFirstName} autoCapitalize="words" />
        {nameChanged && (
          <Button
            label="Enregistrer le prénom"
            loading={busy === 'prenom'}
            onPress={() =>
              act('prenom', async () => {
                await updateFirstName(userId!, firstName);
                return 'Prénom enregistré.';
              })
            }
          />
        )}
        <ThemedText type="small" style={styles.muted}>
          Date de naissance et genre ne se modifient pas ici : ils servent à composer des tables équilibrées. Écrivez-nous
          en cas d’erreur.
        </ThemedText>
      </View>

      <Section title="Origines et langues" onEdit={() => edit('origine')}>
        <ThemedText type="small">{countries.length > 0 ? countries.join(' et ') : 'Non renseignées'}</ThemedText>
        <ThemedText type="small" style={styles.muted}>
          {profile.languages.map((l) => LANGUAGES[l] ?? l).join(', ')}
        </ThemedText>
      </Section>

      <Section title="Religion" onEdit={() => edit('religion')} editLabel={hasReligionConsent ? 'Modifier' : 'Ajouter'}>
        <ThemedText type="small">{religion ?? 'Non renseignée'}</ThemedText>
        <ThemedText type="small" style={styles.muted}>
          Visible par vous seul·e. Jamais montrée aux autres membres ni aux restaurants.
        </ThemedText>
      </Section>

      <Section title="Orientation" onEdit={() => edit('orientation')} editLabel={hasOrientationConsent ? 'Modifier' : 'Ajouter'}>
        <ThemedText type="small">{profile.queue === 'lgbt' ? 'Tables LGBT+' : 'Tables générales'}</ThemedText>
      </Section>

      <Section title="Mes tables idéales" onEdit={() => edit('preferences')}>
        <ThemedText type="small">
          Religion de la table : {profile.wantedReligionRoot ? (getReligion(profile.wantedReligionRoot)?.label ?? '—') : 'non choisie'}
        </ThemedText>
        <ThemedText type="small">
          Région : {profile.wantedRegionId ? (REGION_LABEL.get(profile.wantedRegionId) ?? '—') : 'peu importe'}
        </ThemedText>
        <ThemedText type="small" style={styles.muted}>
          {profile.activities.map((a) => ACTIVITIES[a]).join(', ') || 'Aucune activité'}
        </ThemedText>
      </Section>

      {/* Consentements */}
      {(hasReligionConsent || hasOrientationConsent) && (
        <View style={[styles.card, { backgroundColor: P.blanc }]}>
          <ThemedText type="eyebrow">Mes consentements</ThemedText>
          <ThemedText type="small" style={styles.muted}>
            Retirer un consentement efface aussitôt l’information qu’il couvrait.
          </ThemedText>
          {hasReligionConsent && (
            <Button
              label={confirm === 'religion' ? 'Confirmer le retrait' : 'Retirer mon accord pour la religion'}
              variant="secondary"
              loading={busy === 'religion'}
              onPress={() => withdraw('religion')}
            />
          )}
          {hasOrientationConsent && (
            <Button
              label={confirm === 'orientation' ? 'Confirmer le retrait' : 'Retirer mon accord pour l’orientation'}
              variant="secondary"
              loading={busy === 'orientation'}
              onPress={() => withdraw('orientation')}
            />
          )}
        </View>
      )}

      {message && (
        <ThemedText type="small" style={message.error ? styles.error : styles.muted} accessibilityRole="alert">
          {message.text}
        </ThemedText>
      )}

      <SignOutButton />

      {/* Suppression */}
      <View style={[styles.card, styles.danger]}>
        <ThemedText type="eyebrow">Supprimer mon compte</ThemedText>
        <ThemedText type="small">
          Votre profil, vos réservations, vos messages et vos données sensibles seront définitivement effacés.
          {profile.subscribed ? ' Résiliez d’abord votre abonnement.' : ''}
        </ThemedText>
        <Button
          label={confirm === 'compte' ? 'Oui, supprimer définitivement' : 'Supprimer mon compte'}
          variant="light"
          loading={busy === 'compte'}
          onPress={removeAccount}
        />
        {confirm === 'compte' && (
          <ThemedText type="small" style={styles.warning}>
            Cette action est irréversible. Touchez de nouveau pour confirmer.
          </ThemedText>
        )}
      </View>
    </ScrollView>
  );
}

function Section({
  title,
  onEdit,
  editLabel = 'Modifier',
  children,
}: {
  title: string;
  onEdit: () => void;
  editLabel?: string;
  children: React.ReactNode;
}) {
  const styles = useStyles(makeStyles);
  const P = usePalette();
  return (
    <View style={[styles.card, { backgroundColor: P.blanc }]}>
      <View style={styles.sectionHead}>
        <ThemedText type="eyebrow">{title}</ThemedText>
        <Pressable onPress={onEdit} accessibilityRole="button" accessibilityLabel={`${editLabel} : ${title}`} hitSlop={8}>
          <ThemedText type="smallBold" style={{ color: P.bordeaux }}>
            {editLabel}
          </ThemedText>
        </Pressable>
      </View>
      {children}
    </View>
  );
}

const makeStyles = (P: PaletteCouleurs) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: P.craie },
    content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', padding: Spacing.three, gap: 12, paddingBottom: Spacing.five },
    header: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 4 },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    flex: { flex: 1 },
    card: { borderRadius: Radius.card, padding: 18, gap: 8 },
    sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    danger: { borderWidth: 1.5, borderColor: P.erreur, backgroundColor: P.blanc },
    title: { fontFamily: Typo.displayBold, fontSize: 18 },
    muted: { color: P.muted },
    warning: { color: P.bordeaux },
    error: { color: P.erreur },
  });

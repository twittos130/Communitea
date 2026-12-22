import { MAX_AGE, MIN_AGE, ageOn, formatBirthDateInput, parseFrenchDate, type Gender } from '@akinza/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Chip } from '@/components/ui/chip';
import { StepScreen } from '@/components/ui/step-screen';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { saveIdentity } from '@/lib/onboarding';
import { useSubmit } from '@/lib/use-submit';
import { useUserId } from '@/providers/session';

const GENDERS: { id: Gender; label: string }[] = [
  { id: 'femme', label: 'Femme' },
  { id: 'homme', label: 'Homme' },
];

const BIRTH_DATE_LENGTH = 'JJ/MM/AAAA'.length;

/** Message à afficher pour une date complète, ou null si elle convient. */
function birthDateIssue(birthDate: string, todayIso: string): string | null {
  if (birthDate.length < BIRTH_DATE_LENGTH) return null;
  const iso = parseFrenchDate(birthDate);
  if (!iso) return 'Cette date n’existe pas. Vérifiez le jour et le mois.';
  const age = ageOn(iso, todayIso);
  if (age < MIN_AGE) return `Akinza est réservé aux personnes de ${MIN_AGE} ans et plus.`;
  if (age > MAX_AGE) return 'Vérifiez l’année de naissance.';
  return null;
}

export default function IdentityStep() {
  const userId = useUserId();
  const [firstName, setFirstName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState<Gender | null>(null);
  const { loading, error, run } = useSubmit();

  const todayIso = new Date().toISOString().slice(0, 10);
  const dateIssue = birthDateIssue(birthDate, todayIso);
  const birthIso = dateIssue ? null : parseFrenchDate(birthDate);

  const submit = () => {
    if (!birthIso) return;
    run(async () => {
      await saveIdentity(userId!, { firstName: firstName.trim(), birthDate: birthIso, gender: gender! });
      router.push('/inscription/consentement');
    });
  };

  return (
    <StepScreen
      step="Étape 1 sur 6"
      title="Faisons connaissance"
      subtitle="Seul votre prénom sera visible par les autres membres de votre table."
      primaryLabel="Continuer"
      onPrimary={submit}
      primaryDisabled={!firstName.trim() || !birthIso || !gender}
      loading={loading}
      error={error ?? dateIssue}
    >
      <TextField label="Prénom" value={firstName} onChangeText={setFirstName} autoComplete="given-name" />
      <TextField
        label="Date de naissance"
        value={birthDate}
        onChangeText={(text) => setBirthDate(formatBirthDateInput(text))}
        placeholder="JJ/MM/AAAA"
        maxLength={BIRTH_DATE_LENGTH}
        keyboardType="number-pad"
        inputMode="numeric"
        autoComplete="birthdate-full"
      />
      <View style={styles.group}>
        <ThemedText type="smallBold">Vous êtes</ThemedText>
        <View style={styles.chips}>
          {GENDERS.map((g) => (
            <Chip key={g.id} label={g.label} selected={gender === g.id} onPress={() => setGender(g.id)} />
          ))}
        </View>
      </View>
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});

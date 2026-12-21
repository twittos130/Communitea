import { MIN_AGE, ageOn, parseFrenchDate, type Gender } from '@akinza/shared';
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

export default function IdentityStep() {
  const userId = useUserId();
  const [firstName, setFirstName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [gender, setGender] = useState<Gender | null>(null);
  const { loading, error, setError, run } = useSubmit();

  const submit = () => {
    const iso = parseFrenchDate(birthDate);
    if (!iso) return setError('Saisissez votre date de naissance au format JJ/MM/AAAA.');
    if (ageOn(iso, new Date().toISOString().slice(0, 10)) < MIN_AGE)
      return setError(`Akinza est réservé aux personnes de ${MIN_AGE} ans et plus.`);
    return run(async () => {
      await saveIdentity(userId!, { firstName: firstName.trim(), birthDate: iso, gender: gender! });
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
      primaryDisabled={!firstName.trim() || !birthDate || !gender}
      loading={loading}
      error={error}
    >
      <TextField label="Prénom" value={firstName} onChangeText={setFirstName} autoComplete="given-name" />
      <TextField
        label="Date de naissance"
        value={birthDate}
        onChangeText={setBirthDate}
        placeholder="JJ/MM/AAAA"
        keyboardType="numbers-and-punctuation"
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

import type { Queue } from '@akinza/shared';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Chip } from '@/components/ui/chip';
import { StepScreen } from '@/components/ui/step-screen';
import { Spacing } from '@/constants/theme';
import { useEditMode } from '@/hooks/use-edit-mode';
import { hasConsent, saveConsents, saveQueue } from '@/lib/onboarding';
import { getMyProfile } from '@/lib/profile';
import { useSubmit } from '@/lib/use-submit';
import { useUserId } from '@/providers/session';

type Choice = 'hetero' | 'lgbt' | 'sans-reponse';

const CHOICES: { id: Choice; label: string }[] = [
  { id: 'hetero', label: 'Hétérosexuel·le' },
  { id: 'lgbt', label: 'LGBT+' },
  { id: 'sans-reponse', label: 'Je préfère ne pas répondre' },
];

/** Seule la file de matching est enregistrée (générale ou LGBT+), pas l'orientation détaillée. */
export default function OrientationStep() {
  const userId = useUserId();
  const editing = useEditMode();
  const [consent, setConsent] = useState<boolean | null>(null);
  const [choice, setChoice] = useState<Choice | null>(null);
  const { loading, error, setError, run } = useSubmit();

  useEffect(() => {
    if (!userId) return;
    hasConsent(userId, 'orientation').then(setConsent, (e: Error) => setError(e.message));
    // Seule la file est connue : on ne pré-sélectionne que « LGBT+ ».
    if (editing) getMyProfile().then((p) => p?.queue === 'lgbt' && setChoice('lgbt'), (e: Error) => setError(e.message));
  }, [userId, editing, setError]);

  const next = () => (editing ? router.back() : router.push('/inscription/preferences'));
  const step = editing ? undefined : 'Étape 5 sur 6';

  if (consent === false && editing) {
    return (
      <StepScreen
        title="Votre orientation"
        subtitle="Pour rejoindre les tables LGBT+, Akinza a besoin de votre accord explicite pour utiliser cette information. Elle n'est jamais montrée aux autres membres, ni transmise aux restaurants. Vous pourrez retirer votre accord à tout moment depuis votre profil."
        primaryLabel="J'autorise Akinza à utiliser mon orientation"
        onPrimary={() =>
          run(async () => {
            await saveConsents(userId!, ['orientation']);
            setConsent(true);
          })
        }
        loading={loading}
        error={error}
        secondaryLabel="Pas maintenant"
        onSecondary={() => router.back()}
      >
        {null}
      </StepScreen>
    );
  }

  if (consent === false) {
    return (
      <StepScreen step={step} title="Votre orientation" primaryLabel="Continuer" onPrimary={next}>
        <ThemedText themeColor="textSecondary">
          Vous n'avez pas autorisé Akinza à utiliser votre orientation : vous serez placé·e dans les tables générales.
          Vous pourrez changer d'avis depuis votre profil pour accéder aux tables LGBT+.
        </ThemedText>
      </StepScreen>
    );
  }

  return (
    <StepScreen
      step={step}
      title="Votre orientation"
      subtitle="Les membres LGBT+ peuvent rejoindre des tables entre eux. Votre réponse n'est jamais affichée aux autres membres."
      primaryLabel={editing ? 'Enregistrer' : 'Continuer'}
      onPrimary={() =>
        run(async () => {
          const queue: Queue = choice === 'lgbt' ? 'lgbt' : 'general';
          await saveQueue(userId!, queue);
          next();
        })
      }
      primaryDisabled={!choice || consent === null}
      loading={loading}
      error={error}
    >
      <View style={styles.chips}>
        {CHOICES.map((c) => (
          <Chip key={c.id} label={c.label} selected={choice === c.id} onPress={() => setChoice(c.id)} />
        ))}
      </View>
    </StepScreen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});

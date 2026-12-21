import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { ReligionPicker } from '@/components/religion-picker';
import { StepScreen } from '@/components/ui/step-screen';
import { hasConsent, saveReligion } from '@/lib/onboarding';
import { useSubmit } from '@/lib/use-submit';
import { useUserId } from '@/providers/session';

export default function ReligionStep() {
  const userId = useUserId();
  const [consent, setConsent] = useState<boolean | null>(null);
  const [religionId, setReligionId] = useState<string | null>(null);
  const { loading, error, setError, run } = useSubmit();

  useEffect(() => {
    if (userId) hasConsent(userId, 'religion').then(setConsent, (e: Error) => setError(e.message));
  }, [userId, setError]);

  const next = () => router.push('/inscription/orientation');

  if (consent === false) {
    return (
      <StepScreen
        step="Étape 4 sur 6"
        title="Votre religion"
        primaryLabel="Continuer"
        onPrimary={next}
        secondaryLabel="Revenir au consentement"
        onSecondary={() => router.back()}
      >
        <ThemedText themeColor="textSecondary">
          Vous n'avez pas autorisé Akinza à utiliser votre religion : nous ne vous la demandons donc pas. Vous pourrez
          l'ajouter plus tard depuis votre profil pour accéder aux tables par religion.
        </ThemedText>
      </StepScreen>
    );
  }

  return (
    <StepScreen
      step="Étape 4 sur 6"
      title="Quelle est votre religion ?"
      subtitle="Précisez autant que vous le souhaitez, vous pouvez vous arrêter à n'importe quel niveau. Cette information n'est jamais affichée aux autres membres sans votre accord."
      primaryLabel="Continuer"
      onPrimary={() =>
        run(async () => {
          await saveReligion(userId!, religionId);
          next();
        })
      }
      primaryDisabled={!religionId || consent === null}
      loading={loading}
      error={error}
      secondaryLabel="Je préfère ne pas préciser"
      onSecondary={next}
    >
      <ReligionPicker value={religionId} onChange={setReligionId} />
    </StepScreen>
  );
}

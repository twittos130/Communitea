import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { ReligionPicker } from '@/components/religion-picker';
import { StepScreen } from '@/components/ui/step-screen';
import { useEditMode } from '@/hooks/use-edit-mode';
import { hasConsent, saveConsents, saveReligion } from '@/lib/onboarding';
import { getMyProfile } from '@/lib/profile';
import { useSubmit } from '@/lib/use-submit';
import { useUserId } from '@/providers/session';

export default function ReligionStep() {
  const userId = useUserId();
  const editing = useEditMode();
  const [consent, setConsent] = useState<boolean | null>(null);
  const [religionId, setReligionId] = useState<string | null>(null);
  const { loading, error, setError, run } = useSubmit();

  useEffect(() => {
    if (!userId) return;
    hasConsent(userId, 'religion').then(setConsent, (e: Error) => setError(e.message));
    if (editing) getMyProfile().then((p) => setReligionId(p?.religionId ?? null), (e: Error) => setError(e.message));
  }, [userId, editing, setError]);

  const next = () => (editing ? router.back() : router.push('/inscription/orientation'));
  const step = editing ? undefined : 'Étape 4 sur 6';

  // Depuis le profil, le membre peut donner ici le consentement qu'il avait refusé à l'inscription.
  if (consent === false && editing) {
    return (
      <StepScreen
        title="Votre religion"
        subtitle="Pour rejoindre des tables par religion, Akinza a besoin de votre accord explicite pour utiliser cette information. Elle n'est jamais montrée aux autres membres, ni transmise aux restaurants. Vous pourrez retirer votre accord à tout moment depuis votre profil."
        primaryLabel="J'autorise Akinza à utiliser ma religion"
        onPrimary={() =>
          run(async () => {
            await saveConsents(userId!, ['religion']);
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
      <StepScreen
        step={step}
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
      step={step}
      title="Quelle est votre religion ?"
      subtitle="Précisez autant que vous le souhaitez, vous pouvez vous arrêter à n'importe quel niveau. Cette information n'est jamais affichée aux autres membres sans votre accord."
      primaryLabel={editing ? 'Enregistrer' : 'Continuer'}
      onPrimary={() =>
        run(async () => {
          await saveReligion(userId!, religionId);
          next();
        })
      }
      primaryDisabled={!religionId || consent === null}
      loading={loading}
      error={error}
      secondaryLabel={editing ? undefined : 'Je préfère ne pas préciser'}
      onSecondary={editing ? undefined : next}
    >
      <ReligionPicker value={religionId} onChange={setReligionId} />
    </StepScreen>
  );
}

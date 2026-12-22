import { router } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { StepScreen } from '@/components/ui/step-screen';

export default function DoneStep() {
  return (
    <StepScreen
      title="Bienvenue chez Akinza !"
      subtitle="Votre profil est prêt. Votre première sortie est offerte pendant votre premier mois."
      primaryLabel="Découvrir les sorties"
      onPrimary={() => router.replace('/accueil')}
    >
      <ThemedText themeColor="textSecondary">
        Nous lançons Akinza à Paris. Les premières sorties arrivent bientôt : nous vous préviendrons dès qu'une table
        vous attend.
      </ThemedText>
    </StepScreen>
  );
}

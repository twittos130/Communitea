import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { StepScreen } from '@/components/ui/step-screen';
import { Accent, Spacing } from '@/constants/theme';
import { saveConsents, type ConsentKind } from '@/lib/onboarding';
import { useSubmit } from '@/lib/use-submit';
import { useUserId } from '@/providers/session';

/**
 * Consentement explicite et séparé pour chaque donnée sensible (RGPD art. 9).
 * Aucune case n'est pré-cochée. Ce texte doit être relu par un juriste avant le lancement.
 */
export default function ConsentStep() {
  const userId = useUserId();
  const [religion, setReligion] = useState(false);
  const [orientation, setOrientation] = useState(false);
  const [cgu, setCgu] = useState(false);
  const { loading, error, run } = useSubmit();

  const submit = () =>
    run(async () => {
      const granted: ConsentKind[] = ['cgu'];
      if (religion) granted.push('religion');
      if (orientation) granted.push('orientation');
      await saveConsents(userId!, granted);
      router.push('/inscription/origine');
    });

  return (
    <StepScreen
      step="Étape 2 sur 6"
      title="Vos données, vos choix"
      subtitle="Pour vous proposer des tables qui vous ressemblent, Akinza vous demande des informations sensibles. Elles ne sont jamais montrées aux autres membres sans votre accord, ni transmises aux restaurants."
      primaryLabel="Continuer"
      onPrimary={submit}
      primaryDisabled={!cgu}
      loading={loading}
      error={error}
    >
      <ConsentRow
        value={religion}
        onChange={setReligion}
        title="Ma religion"
        text="J'accepte qu'Akinza utilise ma religion pour former mes tables. Sans ce consentement, nous ne pourrons pas vous proposer de tables par religion."
      />
      <ConsentRow
        value={orientation}
        onChange={setOrientation}
        title="Mon orientation"
        text="J'accepte qu'Akinza utilise mon orientation pour me proposer, si je le souhaite, les tables LGBT+."
      />
      <ConsentRow
        value={cgu}
        onChange={setCgu}
        title="Conditions d'utilisation"
        text="J'accepte les conditions d'utilisation et la politique de confidentialité d'Akinza (obligatoire)."
      />
      <ThemedText type="small" themeColor="textSecondary">
        Vous pouvez retirer chaque consentement à tout moment depuis votre profil.
      </ThemedText>
    </StepScreen>
  );
}

function ConsentRow(props: { value: boolean; onChange: (v: boolean) => void; title: string; text: string }) {
  return (
    <Pressable style={styles.row} onPress={() => props.onChange(!props.value)} accessibilityRole="switch">
      <View style={styles.text}>
        <ThemedText type="smallBold">{props.title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {props.text}
        </ThemedText>
      </View>
      <Switch value={props.value} onValueChange={props.onChange} trackColor={{ true: Accent }} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  text: { flex: 1, gap: Spacing.one },
});

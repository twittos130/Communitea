import {
  ACTIVITIES,
  REGIONS,
  getReligion,
  religionChildren,
  type ActivityType,
  type RegionId,
} from '@akinza/shared';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Chip } from '@/components/ui/chip';
import { StepScreen } from '@/components/ui/step-screen';
import { Spacing } from '@/constants/theme';
import { useEditMode } from '@/hooks/use-edit-mode';
import { getReligionId, savePreferences } from '@/lib/onboarding';
import { getMyProfile } from '@/lib/profile';
import { useSubmit } from '@/lib/use-submit';
import { useUserId } from '@/providers/session';

const ROOTS = religionChildren(null).filter((r) => r.id !== 'sans-religion');
const ALL_ACTIVITIES = Object.keys(ACTIVITIES) as ActivityType[];

export default function PreferencesStep() {
  const userId = useUserId();
  const [religionRoot, setReligionRoot] = useState<string | null>(null);
  const [region, setRegion] = useState<RegionId | null>(null);
  const [activities, setActivities] = useState<ActivityType[]>(ALL_ACTIVITIES);
  const { loading, error, setError, run } = useSubmit();

  const editing = useEditMode();

  // Par défaut, on propose des tables de la même religion que le membre.
  // En modification, on reprend les préférences déjà enregistrées.
  useEffect(() => {
    if (!userId) return;
    if (editing) {
      getMyProfile().then((p) => {
        if (!p) return;
        setReligionRoot(p.wantedReligionRoot);
        setRegion(p.wantedRegionId);
        if (p.activities.length > 0) setActivities(p.activities);
      }, (e: Error) => setError(e.message));
      return;
    }
    getReligionId(userId).then((id) => {
      const root = id ? getReligion(id)?.rootId : undefined;
      if (root && ROOTS.some((r) => r.id === root)) setReligionRoot(root);
    }, (e: Error) => setError(e.message));
  }, [userId, editing, setError]);

  const toggleActivity = (a: ActivityType) =>
    setActivities(activities.includes(a) ? activities.filter((x) => x !== a) : [...activities, a]);

  const submit = () =>
    run(async () => {
      await savePreferences(userId!, { wantedReligionRoot: religionRoot, wantedRegionId: region, activities });
      if (editing) router.back();
      else router.replace('/inscription/fin');
    });

  return (
    <StepScreen
      step={editing ? undefined : 'Étape 6 sur 6'}
      title="Vos tables idéales"
      subtitle="Avec qui aimeriez-vous sortir ?"
      primaryLabel={editing ? 'Enregistrer' : 'Terminer'}
      onPrimary={submit}
      primaryDisabled={activities.length === 0}
      loading={loading}
      error={error}
    >
      <View style={styles.group}>
        <ThemedText type="smallBold">Religion de la table</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Ce critère est toujours respecté.
        </ThemedText>
        <View style={styles.chips}>
          {ROOTS.map((r) => (
            <Chip
              key={r.id}
              label={r.label}
              selected={religionRoot === r.id}
              onPress={() => setReligionRoot(religionRoot === r.id ? null : r.id)}
            />
          ))}
        </View>
      </View>

      <View style={styles.group}>
        <ThemedText type="smallBold">Région d'origine (facultatif)</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Nous en tenons compte autant que possible.
        </ThemedText>
        <View style={styles.chips}>
          {REGIONS.map((r) => (
            <Chip
              key={r.id}
              label={r.label}
              selected={region === r.id}
              onPress={() => setRegion(region === r.id ? null : r.id)}
            />
          ))}
        </View>
      </View>

      <View style={styles.group}>
        <ThemedText type="smallBold">Activités qui vous intéressent</ThemedText>
        <View style={styles.chips}>
          {ALL_ACTIVITIES.map((a) => (
            <Chip key={a} label={ACTIVITIES[a]} selected={activities.includes(a)} onPress={() => toggleActivity(a)} />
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

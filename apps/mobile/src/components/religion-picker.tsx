import { religionChildren, religionPath, type FlatReligion } from '@akinza/shared';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Accent, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  /** Religion choisie (n'importe quel niveau de l'arbre), ou null. */
  value: string | null;
  onChange: (religionId: string | null) => void;
};

/**
 * Sélecteur hiérarchique : chaque choix fait apparaître le niveau suivant
 * (Chrétien → Orthodoxe → Orthodoxe oriental → Copte orthodoxe).
 * Toucher à nouveau un choix déjà sélectionné revient au niveau précédent.
 */
export function ReligionPicker({ value, onChange }: Props) {
  const path = value ? religionPath(value) : [];
  const levels: { parentId: string | null; options: FlatReligion[] }[] = [
    { parentId: null, options: religionChildren(null) },
  ];
  for (const node of path) {
    const options = religionChildren(node.id);
    if (options.length > 0) levels.push({ parentId: node.id, options });
  }

  return (
    <View style={styles.container}>
      {levels.map((level, depth) => {
        const selectedId = path[depth]?.id;
        return (
          <View key={level.parentId ?? 'root'} style={styles.level}>
            {depth > 0 && (
              <ThemedText type="small" themeColor="textSecondary">
                Préciser (facultatif)
              </ThemedText>
            )}
            <View style={styles.chips}>
              {level.options.map((option) => (
                <Chip
                  key={option.id}
                  label={option.label}
                  selected={option.id === selectedId}
                  onPress={() => onChange(option.id === selectedId ? level.parentId : option.id)}
                />
              ))}
            </View>
          </View>
        );
      })}

      {path.length > 0 && (
        <ThemedText type="smallBold">Votre choix : {path.map((p) => p.label).join(' › ')}</ThemedText>
      )}
    </View>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        { borderColor: selected ? Accent : theme.backgroundSelected },
        selected && { backgroundColor: Accent },
      ]}
    >
      <ThemedText type="small" style={selected ? styles.chipTextSelected : undefined}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.four },
  level: { gap: Spacing.two },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: {
    borderWidth: 1.5,
    borderRadius: 999,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  chipTextSelected: { color: '#ffffff' },
});

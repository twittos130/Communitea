import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { usePalette } from '@/hooks/use-palette';

/** Lien discret sous un formulaire (« Mot de passe oublié ? », « Créer un compte »…). */
export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  const P = usePalette();
  return (
    <Pressable onPress={onPress} accessibilityRole="link" hitSlop={8} style={styles.link}>
      <ThemedText type="smallBold" style={{ color: P.bordeaux, textDecorationLine: 'underline' }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({ link: { alignSelf: 'flex-start', paddingVertical: 4 } });

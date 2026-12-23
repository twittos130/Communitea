import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Radius, SurCitron, Typo } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  /** primary : citron · secondary : contour · light : fond carte, posé sur un bloc coloré. */
  variant?: 'primary' | 'secondary' | 'light';
};

export function Button({ label, onPress, disabled, loading, variant = 'primary' }: Props) {
  const P = usePalette();
  const primary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      style={({ pressed }) => [
        styles.button,
        primary && { backgroundColor: P.citron },
        variant === 'secondary' && { borderColor: P.encre, borderWidth: 1.5 },
        variant === 'light' && { backgroundColor: P.blanc },
        pressed && styles.pressed,
        (disabled || loading) && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={primary ? SurCitron : P.encre} />
      ) : (
        <ThemedText style={[styles.label, primary && styles.labelPrimary]}>{label}</ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: Radius.pill, minHeight: 52, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.4 },
  label: { fontFamily: Typo.bold, fontSize: 15 },
  /** Sur le citron, l'encre du mode clair, dans les deux modes. */
  labelPrimary: { color: SurCitron },
});

import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Accent, Palette, Radius, Typo } from '@/constants/theme';

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  /** primary : terracotta · secondary : contour · light : fond blanc, posé sur un bloc coloré. */
  variant?: 'primary' | 'secondary' | 'light';
};

export function Button({ label, onPress, disabled, loading, variant = 'primary' }: Props) {
  const primary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && { backgroundColor: Accent },
        variant === 'secondary' && styles.secondary,
        variant === 'light' && { backgroundColor: Palette.blanc },
        pressed && styles.pressed,
        (disabled || loading) && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={primary ? Palette.blanc : Accent} />
      ) : (
        <ThemedText style={[styles.label, primary && styles.labelPrimary]}>{label}</ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: Radius.pill, minHeight: 52, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' },
  secondary: { borderColor: Palette.cafe, borderWidth: 1.5 },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.4 },
  label: { fontFamily: Typo.bold, fontSize: 15 },
  labelPrimary: { color: Palette.blanc },
});

import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Accent, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'secondary';
};

export function Button({ label, onPress, disabled, loading, variant = 'primary' }: Props) {
  const theme = useTheme();
  const primary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      style={[
        styles.button,
        primary ? { backgroundColor: Accent } : { borderColor: theme.backgroundSelected, borderWidth: 1.5 },
        (disabled || loading) && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={primary ? '#ffffff' : Accent} />
      ) : (
        <ThemedText style={[styles.label, primary && styles.labelPrimary]}>{label}</ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: Spacing.four, paddingVertical: Spacing.three, alignItems: 'center' },
  disabled: { opacity: 0.4 },
  label: { fontWeight: 700 },
  labelPrimary: { color: '#ffffff' },
});

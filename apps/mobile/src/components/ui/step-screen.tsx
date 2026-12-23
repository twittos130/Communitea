import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { usePalette } from '@/hooks/use-palette';

type Props = {
  /** Ex. « Étape 2 sur 6 » ; absent sur les écrans hors parcours. */
  step?: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
  error?: string | null;
  primaryLabel: string;
  onPrimary: () => void;
  primaryDisabled?: boolean;
  loading?: boolean;
  secondaryLabel?: string;
  onSecondary?: () => void;
};

/** Mise en page commune des écrans d'inscription : titre, contenu, bouton en bas. */
export function StepScreen(props: Props) {
  const P = usePalette();
  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {props.step && (
            <ThemedText type="small" themeColor="textSecondary">
              {props.step}
            </ThemedText>
          )}
          <ThemedText type="subtitle">{props.title}</ThemedText>
          {props.subtitle && <ThemedText themeColor="textSecondary">{props.subtitle}</ThemedText>}
          <View style={styles.body}>{props.children}</View>
          {props.error && (
            <ThemedText type="small" style={{ color: P.erreur }} accessibilityRole="alert">
              {props.error}
            </ThemedText>
          )}
          <View style={styles.actions}>
            <Button
              label={props.primaryLabel}
              onPress={props.onPrimary}
              disabled={props.primaryDisabled}
              loading={props.loading}
            />
            {props.secondaryLabel && props.onSecondary && (
              <Button label={props.secondaryLabel} onPress={props.onSecondary} variant="secondary" />
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  body: { gap: Spacing.four, marginTop: Spacing.two },
  actions: { gap: Spacing.three, marginTop: Spacing.three },
});

import { router } from 'expo-router';
import { useState } from 'react';

import { StepScreen } from '@/components/ui/step-screen';
import { TextField } from '@/components/ui/text-field';
import { EMAIL_PATTERN } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { useSubmit } from '@/lib/use-submit';

/** Mot de passe oublié : connexion par un code à 6 chiffres reçu par e-mail. */
export default function EmailCodeScreen() {
  const [email, setEmail] = useState('');
  const { loading, error, run } = useSubmit();
  const valid = EMAIL_PATTERN.test(email.trim());

  const submit = () =>
    run(async () => {
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: { shouldCreateUser: false },
      });
      if (authError) throw new Error("Impossible d'envoyer le code pour le moment. Réessayez dans quelques minutes.");
      router.push({ pathname: '/connexion/code', params: { email: email.trim().toLowerCase() } });
    });

  return (
    <StepScreen
      title="Recevoir un code"
      subtitle="Nous vous envoyons un code à 6 chiffres pour vous connecter sans mot de passe."
      primaryLabel="Recevoir mon code"
      onPrimary={submit}
      primaryDisabled={!valid}
      loading={loading}
      error={error}
      secondaryLabel="Retour"
      onSecondary={() => router.back()}
    >
      <TextField
        label="E-mail"
        value={email}
        onChangeText={setEmail}
        placeholder="prenom@exemple.fr"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        inputMode="email"
        onSubmitEditing={valid ? submit : undefined}
      />
    </StepScreen>
  );
}

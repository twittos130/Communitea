import { router } from 'expo-router';
import { useState } from 'react';

import { StepScreen } from '@/components/ui/step-screen';
import { TextField } from '@/components/ui/text-field';
import { supabase } from '@/lib/supabase';
import { useSubmit } from '@/lib/use-submit';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const { loading, error, run } = useSubmit();
  const valid = EMAIL_PATTERN.test(email.trim());

  const submit = () =>
    run(async () => {
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: { shouldCreateUser: true },
      });
      if (authError) throw new Error("Impossible d'envoyer le code pour le moment. Réessayez dans quelques minutes.");
      router.push({ pathname: '/connexion/code', params: { email: email.trim().toLowerCase() } });
    });

  // Développement uniquement : session anonyme Supabase pour tester l'appli sans recevoir d'e-mail.
  // Nécessite « Allow anonymous sign-ins » dans Supabase. Le bouton n'existe pas dans l'appli publiée.
  const devSignIn = () =>
    run(async () => {
      const { error: authError } = await supabase.auth.signInAnonymously();
      if (authError) throw new Error('Connexion de test refusée : activez les connexions anonymes dans Supabase.');
      router.replace('/');
    });

  return (
    <StepScreen
      title="Votre adresse e-mail"
      subtitle="Nous vous envoyons un code à 6 chiffres pour vous connecter, sans mot de passe."
      primaryLabel="Recevoir mon code"
      onPrimary={submit}
      primaryDisabled={!valid}
      loading={loading}
      error={error}
      secondaryLabel={__DEV__ ? 'Continuer sans e-mail (test)' : undefined}
      onSecondary={__DEV__ ? devSignIn : undefined}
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

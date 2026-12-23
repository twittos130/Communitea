import { router } from 'expo-router';
import { useState } from 'react';

import { StepScreen } from '@/components/ui/step-screen';
import { TextField } from '@/components/ui/text-field';
import { TextLink } from '@/components/ui/text-link';
import { EMAIL_PATTERN, signIn } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { useSubmit } from '@/lib/use-submit';

/** Se connecter : e-mail et mot de passe. Le code par e-mail reste possible. */
export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { loading, error, run } = useSubmit();
  const valid = EMAIL_PATTERN.test(email.trim()) && password.length > 0;

  const submit = () =>
    run(async () => {
      await signIn(email, password);
      router.replace('/');
    });

  // Développement uniquement : session anonyme Supabase pour tester l'appli sans compte.
  // Nécessite « Allow anonymous sign-ins » dans Supabase. Le lien n'existe pas dans l'appli publiée.
  const devSignIn = () =>
    run(async () => {
      const { error: authError } = await supabase.auth.signInAnonymously();
      if (authError) throw new Error('Connexion de test refusée : activez les connexions anonymes dans Supabase.');
      router.replace('/');
    });

  return (
    <StepScreen
      title="Bon retour parmi nous"
      subtitle="Connectez-vous avec votre adresse e-mail et votre mot de passe."
      primaryLabel="Se connecter"
      onPrimary={submit}
      primaryDisabled={!valid}
      loading={loading}
      error={error}
      secondaryLabel="Créer un compte"
      onSecondary={() => router.replace('/connexion/inscription')}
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
      />
      <TextField
        label="Mot de passe"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={valid ? submit : undefined}
      />
      <TextLink label="Mot de passe oublié ? Recevoir un code par e-mail" onPress={() => router.push('/connexion/code-email')} />
      {__DEV__ && <TextLink label="Continuer sans compte (test)" onPress={devSignIn} />}
    </StepScreen>
  );
}

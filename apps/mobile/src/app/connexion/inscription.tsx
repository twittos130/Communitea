import { router } from 'expo-router';
import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { StepScreen } from '@/components/ui/step-screen';
import { TextField } from '@/components/ui/text-field';
import { EMAIL_PATTERN, PASSWORD_MIN_LENGTH, signUp } from '@/lib/auth';
import { useSubmit } from '@/lib/use-submit';

/** Créer un compte : e-mail et mot de passe, puis le parcours d'inscription. */
export default function SignUpScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { loading, error, run } = useSubmit();

  const emailOk = EMAIL_PATTERN.test(email.trim());
  const passwordOk = password.length >= PASSWORD_MIN_LENGTH;
  const same = password === confirmation;
  const valid = emailOk && passwordOk && same;

  const submit = () =>
    run(async () => {
      const { needsConfirmation } = await signUp(email, password);
      if (needsConfirmation) setSentTo(email.trim().toLowerCase());
      else router.replace('/inscription/identite');
    });

  if (sentTo) {
    return (
      <StepScreen
        title="Confirmez votre adresse"
        subtitle={`Nous avons envoyé un lien à ${sentTo}. Ouvrez-le, puis revenez vous connecter. Pensez à regarder dans vos courriers indésirables.`}
        primaryLabel="Se connecter"
        onPrimary={() => router.replace('/connexion')}
      >
        {null}
      </StepScreen>
    );
  }

  return (
    <StepScreen
      title="Créer votre compte"
      subtitle="Quelques secondes, puis nous faisons connaissance."
      primaryLabel="Créer mon compte"
      onPrimary={submit}
      primaryDisabled={!valid}
      loading={loading}
      error={error}
      secondaryLabel="J'ai déjà un compte"
      onSecondary={() => router.replace('/connexion')}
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
        hint={`Au moins ${PASSWORD_MIN_LENGTH} caractères.`}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <TextField
        label="Confirmez le mot de passe"
        value={confirmation}
        onChangeText={setConfirmation}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        onSubmitEditing={valid ? submit : undefined}
      />
      {confirmation.length > 0 && !same && (
        <ThemedText type="small" themeColor="textSecondary">
          Les deux mots de passe ne sont pas identiques.
        </ThemedText>
      )}
    </StepScreen>
  );
}

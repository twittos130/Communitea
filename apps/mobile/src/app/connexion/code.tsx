import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { StepScreen } from '@/components/ui/step-screen';
import { TextField } from '@/components/ui/text-field';
import { supabase } from '@/lib/supabase';
import { useSubmit } from '@/lib/use-submit';

export default function CodeScreen() {
  const { email } = useLocalSearchParams<{ email: string }>();
  const [code, setCode] = useState('');
  const { loading, error, run } = useSubmit();
  const valid = /^\d{6}$/.test(code);

  const submit = () =>
    run(async () => {
      const { error: authError } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
      if (authError) throw new Error('Ce code est incorrect ou a expiré. Vérifiez-le ou demandez-en un nouveau.');
      router.replace('/inscription/identite');
    });

  return (
    <StepScreen
      title="Saisissez votre code"
      subtitle={`Nous l'avons envoyé à ${email}. Pensez à regarder dans vos courriers indésirables.`}
      primaryLabel="Valider"
      onPrimary={submit}
      primaryDisabled={!valid}
      loading={loading}
      error={error}
      secondaryLabel="Changer d'adresse"
      onSecondary={() => router.back()}
    >
      <TextField
        label="Code à 6 chiffres"
        value={code}
        onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
        placeholder="123456"
        keyboardType="number-pad"
        inputMode="numeric"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={6}
        onSubmitEditing={valid ? submit : undefined}
      />
    </StepScreen>
  );
}

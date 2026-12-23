import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { signOut } from '@/lib/auth';
import { useSession } from '@/providers/session';

/**
 * Déconnexion, puis retour à l'écran de bienvenue.
 * Un compte de test (anonyme) serait perdu : on demande une confirmation.
 */
export function SignOutButton() {
  const { session } = useSession();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const anonymous = session?.user.is_anonymous === true;

  const press = async () => {
    if (anonymous && !confirming) {
      setConfirming(true);
      return;
    }
    setBusy(true);
    try {
      await signOut();
    } finally {
      setBusy(false);
      router.replace('/');
    }
  };

  return (
    <View style={{ gap: 8 }}>
      <Button label={confirming ? 'Me déconnecter quand même' : 'Se déconnecter'} variant="secondary" loading={busy} onPress={press} />
      {confirming && (
        <ThemedText type="small" themeColor="textSecondary">
          Vous utilisez un compte de test sans e-mail : une fois déconnecté·e, vous ne pourrez plus le retrouver.
        </ThemedText>
      )}
    </View>
  );
}

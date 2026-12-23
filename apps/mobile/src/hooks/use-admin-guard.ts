import { useEffect, useState } from 'react';

import { isAdmin } from '@/lib/admin';
import { useSession, useUserId } from '@/providers/session';

/**
 * Accès aux écrans admin : `allowed` vaut null pendant la vérification, puis true ou false.
 * `signedOut` indique qu'il faut renvoyer vers la connexion.
 */
export function useAdminGuard(): { allowed: boolean | null; signedOut: boolean } {
  const { loading } = useSession();
  const userId = useUserId();
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    if (userId) isAdmin().then(setAllowed);
  }, [userId]);

  return { allowed, signedOut: !loading && !userId };
}

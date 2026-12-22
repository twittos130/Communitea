import { useEffect, useState } from 'react';

/** L'heure courante, rafraîchie toutes les `intervalMs` (30 s par défaut) pour les comptes à rebours. */
export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

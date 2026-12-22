import { useEffect } from 'react';
import { AppState } from 'react-native';

/** Appelle `callback` quand l'appli revient au premier plan (par exemple après le paiement). */
export function useOnReturn(callback: () => void): void {
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') callback();
    });
    return () => sub.remove();
  }, [callback]);
}

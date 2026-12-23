import 'expo-sqlite/localStorage/install';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance, Platform } from 'react-native';

import type { ColorScheme } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

/** Choix du membre : suivre le téléphone, ou forcer le mode clair ou le mode nuit. */
export type AppearancePreference = 'systeme' | 'clair' | 'sombre';

export const APPEARANCE_OPTIONS: { value: AppearancePreference; label: string }[] = [
  { value: 'systeme', label: 'Automatique' },
  { value: 'clair', label: 'Clair' },
  { value: 'sombre', label: 'Nuit' },
];

/** Mémorisé sur l'appareil, pas dans le profil : c'est un réglage d'écran, pas une donnée du membre. */
const STORAGE_KEY = 'akinza.apparence';

function readPreference(): AppearancePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'clair' || stored === 'sombre' ? stored : 'systeme';
  } catch {
    return 'systeme';
  }
}

/** Mode effectif : la préférence l'emporte ; en automatique, c'est le réglage du téléphone. */
export function resolveScheme(preference: AppearancePreference, system: ColorScheme | null | undefined): ColorScheme {
  if (preference === 'clair') return 'light';
  if (preference === 'sombre') return 'dark';
  return system === 'dark' ? 'dark' : 'light';
}

type AppearanceState = {
  preference: AppearancePreference;
  scheme: ColorScheme;
  setPreference: (preference: AppearancePreference) => void;
};

const AppearanceContext = createContext<AppearanceState>({ preference: 'systeme', scheme: 'light', setPreference: () => {} });

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setStoredPreference] = useState<AppearancePreference>(readPreference);
  const scheme = resolveScheme(preference, system);

  const setPreference = useCallback((next: AppearancePreference) => {
    setStoredPreference(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Sans stockage, le choix vaut pour la session.
    }
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') {
      // Champs, barres de défilement et autres éléments du navigateur suivent le mode.
      document.documentElement.style.colorScheme = scheme;
    } else {
      // Clavier, alertes et autres éléments natifs suivent le mode ; « unspecified » rend la main au téléphone.
      Appearance.setColorScheme(preference === 'systeme' ? 'unspecified' : scheme);
    }
  }, [preference, scheme]);

  const value = useMemo(() => ({ preference, scheme, setPreference }), [preference, scheme, setPreference]);

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance() {
  return useContext(AppearanceContext);
}

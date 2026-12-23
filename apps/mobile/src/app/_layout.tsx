import { Gabarito_700Bold, Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';

import { usePalette } from '@/hooks/use-palette';
import { useNotificationNavigation } from '@/lib/notifications';
import { AppearanceProvider, useAppearance } from '@/providers/appearance';
import { SessionProvider } from '@/providers/session';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Gabarito_700Bold,
    Gabarito_800ExtraBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const ready = fontsLoaded || fontError !== null;
  useNotificationNavigation();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <SessionProvider>
      <AppearanceProvider>
        <Navigation />
      </AppearanceProvider>
    </SessionProvider>
  );
}

/** La navigation prend les couleurs du mode en cours : fond, en-têtes, barre d'état. */
function Navigation() {
  const { scheme } = useAppearance();
  const P = usePalette();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...base,
    colors: { ...base.colors, background: P.craie, card: P.craie, text: P.encre, primary: P.bordeaux, border: P.line },
  };

  useEffect(() => {
    // Fond de la vue racine, visible pendant les transitions entre écrans.
    SystemUI.setBackgroundColorAsync(P.craie);
  }, [P.craie]);

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', title: '', headerShadowVisible: false }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="accueil" options={{ headerShown: false }} />
        <Stack.Screen name="inscription" options={{ headerShown: false }} />
      </Stack>
    </ThemeProvider>
  );
}

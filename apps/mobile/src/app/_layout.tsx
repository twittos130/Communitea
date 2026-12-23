// Un import par graisse : passer par l'index du paquet embarquerait les 24 fichiers de police dans l'appli.
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito/800ExtraBold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { FontDisplay, useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { usePalette } from '@/hooks/use-palette';
import { useNotificationNavigation } from '@/lib/notifications';
import { AppearanceProvider, useAppearance } from '@/providers/appearance';
import { SessionProvider } from '@/providers/session';

SplashScreen.preventAutoHideAsync();

/** Sur le web, le texte s'affiche avec la police du navigateur en attendant la nôtre. */
const font = (uri: number) => ({ uri, display: FontDisplay.SWAP });

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Gabarito_700Bold: font(Gabarito_700Bold),
    Gabarito_800ExtraBold: font(Gabarito_800ExtraBold),
    Inter_400Regular: font(Inter_400Regular),
    Inter_500Medium: font(Inter_500Medium),
    Inter_600SemiBold: font(Inter_600SemiBold),
    Inter_700Bold: font(Inter_700Bold),
  });
  // Sur téléphone, les polices sont dans l'appli ; sur le web, elles se téléchargent et ne doivent rien bloquer.
  const ready = Platform.OS === 'web' || fontsLoaded || fontError !== null;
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

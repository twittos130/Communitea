import { Gabarito_700Bold, Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { Palette } from '@/constants/theme';
import { useNotificationNavigation } from '@/lib/notifications';
import { SessionProvider } from '@/providers/session';

SplashScreen.preventAutoHideAsync();

const navigationTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: Palette.craie, card: Palette.craie, text: Palette.encre, primary: Palette.bordeaux },
};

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
      <ThemeProvider value={navigationTheme}>
        <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', title: '', headerShadowVisible: false }}>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="accueil" options={{ headerShown: false }} />
          <Stack.Screen name="inscription" options={{ headerShown: false }} />
        </Stack>
      </ThemeProvider>
    </SessionProvider>
  );
}

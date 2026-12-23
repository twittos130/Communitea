/**
 * Notifications : table prête, révélation de la veille, rappel, nouveaux messages, envie réciproque.
 *
 * Les textes sont écrits par la base et restent neutres sur l'écran verrouillé.
 * Les notifications à distance demandent une version de développement ou de production de l'appli
 * (pas Expo Go sur Android) et un projet EAS : sans cela, on ne fait simplement rien.
 */
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { Palette } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

function pushSupported(): boolean {
  if (Platform.OS === 'web' || !Device.isDevice) return false;
  const expoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  return !(expoGo && Platform.OS === 'android');
}

function projectId(): string | undefined {
  return (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId ?? Constants.easConfig?.projectId;
}

/**
 * Enregistre l'appareil pour les notifications.
 * `ask` : demander l'autorisation si elle n'a pas encore été donnée (à un moment qui a du sens,
 * par exemple juste après une réservation). Sinon, on enregistre seulement si c'est déjà accordé.
 */
export async function registerForPush({ ask }: { ask: boolean }): Promise<void> {
  if (!pushSupported()) return;
  const id = projectId();
  if (!id) {
    if (__DEV__) console.warn('[notifications] projet EAS absent : lancez « npx eas-cli init » pour les activer.');
    return;
  }

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted' && ask) status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Akinza',
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: Palette.bordeaux,
    });
  }

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: id });
    await supabase.rpc('register_push_token', { p_token: token, p_platform: Platform.OS });
  } catch (e) {
    if (__DEV__) console.warn('[notifications]', (e as Error).message);
  }
}

/** Détache l'appareil du compte (à la déconnexion) : il ne reçoit plus les notifications de ce membre. */
export async function unregisterForPush(): Promise<void> {
  if (!pushSupported()) return;
  const id = projectId();
  if (!id) return;
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: id });
    await supabase.rpc('unregister_push_token', { p_token: token });
  } catch (e) {
    if (__DEV__) console.warn('[notifications]', (e as Error).message);
  }
}

/** Ouvre le bon écran quand le membre touche une notification. */
export function useNotificationNavigation(): void {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const url = response?.notification.request.content.data?.url;
      if (typeof url === 'string' && url.startsWith('/')) router.push(url as Href);
    };
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);
}

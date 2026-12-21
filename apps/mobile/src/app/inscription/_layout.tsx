import { Redirect, Stack } from 'expo-router';

import { useSession } from '@/providers/session';

/** Les écrans d'inscription demandent d'être connecté. */
export default function OnboardingLayout() {
  const { session, loading } = useSession();
  if (loading) return null;
  if (!session) return <Redirect href="/connexion" />;
  return <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', title: '' }} />;
}

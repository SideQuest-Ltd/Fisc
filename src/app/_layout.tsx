import { Stack, useSegments, useRouter } from 'expo-router';
import { useEffect } from 'react';
import useAuth from '../hooks/useAuth';

export default function RootLayout() {
  const { user, profile, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inOnboardingGroup = segments[0] === '(onboarding)';
    const inTabsGroup = segments[0] === '(tabs)';
    const inSettingsRoute = segments[0] === 'settings';
    const inAddGoalRoute = segments[0] === 'add-goal';

    if (!user && !inAuthGroup) {
      router.replace('/(auth)/sign-in');
    } else if (user && profile?.onboarded !== true && !inOnboardingGroup) {
      router.replace('/(onboarding)/quiz');
    } else if (user && profile?.onboarded === true && !inTabsGroup && !inSettingsRoute && !inAddGoalRoute) {
      router.replace('/(tabs)/dashboard');
    }
  }, [user, profile, loading, segments]);

  if (loading) {
    return null;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}

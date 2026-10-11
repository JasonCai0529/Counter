import { Redirect } from 'expo-router';

import { DashboardScreen } from '@/features/dashboard/DashboardScreen';
import { preferences } from '@/platform/preferences/preferences';

export default function DashboardRoute() {
  if (!preferences.hasCompletedOnboarding()) return <Redirect href="/onboarding" />;
  return <DashboardScreen />;
}

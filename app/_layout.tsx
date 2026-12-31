import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';

import { markAppReady } from '@/features/intro/introGate';
import { IntroOverlay } from '@/features/intro/IntroOverlay';
import { AppLifecycle } from '@/platform/lifecycle/AppLifecycle';
import { preferences } from '@/platform/preferences/preferences';
import { DatabaseProvider } from '@/services/DatabaseProvider';
import { ErrorState, SafeArea } from '@/shared/components';
import { createStyles, setTheme, useTheme } from '@/shared/theme';

// The chosen theme is in place before the first frame (D-053).
setTheme(preferences.themeId());

// The intro overlay hides the launch screen once it covers it (D-049).
SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** The app underneath can be seen: the intro may fade. */
function AppReady() {
  useEffect(() => {
    markAppReady();
  }, []);
  return null;
}

export default function RootLayout() {
  const styles = useStyles();
  const { color } = useTheme();
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // SQLite is local truth: caches are invalidated explicitly after
          // mutations, and failures are real errors, not network blips.
          queries: { staleTime: Infinity, gcTime: 5 * 60_000, retry: false, networkMode: 'always' },
          mutations: { retry: false, networkMode: 'always' },
        },
      }),
  );

  return (
    <GestureHandlerRootView style={styles.fill}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <QueryClientProvider client={queryClient}>
          <StatusBar style="dark" />
          <DatabaseProvider
            renderLoading={() => <View style={styles.boot} />}
            renderError={(error, retry) => (
              <SafeArea style={styles.errorScreen}>
                <AppReady />
                <ErrorState
                  title="Counter couldn’t open your data"
                  body={`${error.userMessage} If this keeps happening, restart your iPhone and try again.`}
                  onRetry={retry}
                />
              </SafeArea>
            )}
          >
            <AppReady />
            <AppLifecycle />
            <Stack
              screenOptions={{
                headerStyle: { backgroundColor: color.background },
                headerShadowVisible: false,
                headerTintColor: color.accent,
                headerTitleStyle: { color: color.textPrimary, fontWeight: '700' },
                headerBackButtonDisplayMode: 'minimal',
                contentStyle: { backgroundColor: color.background },
                // Swipe right from anywhere on a screen to go back, not only the edge.
                fullScreenGestureEnabled: true,
              }}
            >
              <Stack.Screen name="index" options={{ headerShown: false, title: 'Counter' }} />
              <Stack.Screen
                name="onboarding/index"
                options={{ headerShown: false, gestureEnabled: false, animation: 'fade' }}
              />
              <Stack.Screen
                name="counter/new"
                options={{ headerShown: false, presentation: 'fullScreenModal' }}
              />
              <Stack.Screen
                name="counter/[counterId]/index"
                options={{ headerShown: false, title: 'Counter' }}
              />
              <Stack.Screen name="counter/[counterId]/history" options={{ title: 'History' }} />
              <Stack.Screen name="counter/[counterId]/period/[periodKey]" options={{ title: '' }} />
              <Stack.Screen
                name="counter/[counterId]/statistics"
                options={{ title: 'Statistics' }}
              />
              <Stack.Screen
                name="counter/[counterId]/settings"
                options={{ title: 'Counter settings' }}
              />
              <Stack.Screen name="counter/[counterId]/reward" options={{ title: 'Reward clip' }} />
              <Stack.Screen
                name="counter/[counterId]/reward-trim"
                options={{ title: 'Choose the part' }}
              />
              <Stack.Screen name="counter/[counterId]/reminder" options={{ title: 'Reminder' }} />
              <Stack.Screen name="activity" options={{ title: 'Recent activity' }} />
              <Stack.Screen name="past" options={{ title: 'Past Counters' }} />
              <Stack.Screen name="tasks/index" options={{ title: '' }} />
              <Stack.Screen name="tasks/edit" options={{ presentation: 'modal', title: 'Task' }} />
              <Stack.Screen
                name="tasks/repeat"
                options={{ presentation: 'modal', title: 'Repeat a list' }}
              />
              <Stack.Screen name="tasks/day/[date]" options={{ title: '' }} />
              <Stack.Screen name="settings/index" options={{ title: 'Settings' }} />
              <Stack.Screen name="settings/theme" options={{ title: 'Theme' }} />
              <Stack.Screen name="settings/data" options={{ title: 'Data & backup' }} />
              <Stack.Screen name="settings/privacy" options={{ title: 'Privacy' }} />
            </Stack>
          </DatabaseProvider>
          <IntroOverlay />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const useStyles = createStyles(({ color }) => ({
  fill: { flex: 1 },
  boot: { flex: 1, backgroundColor: color.background },
  errorScreen: {
    flex: 1,
    backgroundColor: color.background,
    padding: 20,
    justifyContent: 'center',
  },
}));

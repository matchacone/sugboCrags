import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, Platform } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import {
  IBMPlexMono_500Medium,
  IBMPlexMono_600SemiBold,
} from '@expo-google-fonts/ibm-plex-mono';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { ThemeProvider, useTheme } from '../src/theme/ThemeProvider';
import { AppStateProvider } from '../src/state/AppState';
import { AccountProvider, useAccount } from '../src/state/AccountState';
import { CommunityProvider } from '../src/state/CommunityState';
import { SharingProvider } from '../src/state/SharingState';
import { SocialProvider } from '../src/state/SocialState';
import { createSQLiteSocialPersistence } from '../src/lib/social-db';
import { DB_NAME } from '../src/lib/tick-db';
import { DatabaseGate } from '../src/components/recovery/DatabaseGate';
import { FullWindowOverlay } from 'react-native-screens';
import { LaunchScreen } from '../src/components/splash/LaunchScreen';
import { UndoToast } from '../src/components/ui/Primitives';
import { radius } from '../src/theme/shape';

void SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { colorScheme } = useTheme();

  // One detent per sheet: the sheet is laid out at its largest detent, so a second,
  // taller detent would push the pinned bottom button off-screen at the smaller one.
  const sheetOptions = (detent: number) => ({
    presentation: 'formSheet' as const,
    sheetAllowedDetents: [detent],
    sheetGrabberVisible: true,
    // Android: without this the sheet waits for a window-insets event that may never come, and stays
    // invisible while still taking touches (react-native-screens#4010). No effect on iOS.
    sheetShouldOverflowTopInset: true,
    sheetCornerRadius: radius.sheet,
    contentStyle: { backgroundColor: colorScheme.surfaceContainerLow },
  });

  return (
    <View style={[styles.container, { backgroundColor: colorScheme.surface }]}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colorScheme.surface },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="crag/[cragId]" />
        <Stack.Screen name="crag/[cragId]/[sectorId]" />
        <Stack.Screen name="route/[routeId]" options={sheetOptions(0.7)} />
        <Stack.Screen name="log/[routeId]" options={sheetOptions(0.92)} />
        <Stack.Screen name="settings" options={sheetOptions(0.92)} />
        <Stack.Screen name="account" options={sheetOptions(0.92)} />
        <Stack.Screen name="entry/new" options={sheetOptions(0.92)} />
        <Stack.Screen name="entry/choose" options={sheetOptions(0.65)} />
        <Stack.Screen name="entry/gym-session" options={sheetOptions(0.92)} />
        <Stack.Screen name="entry/[entryId]" options={sheetOptions(0.92)} />
        <Stack.Screen name="gym" options={sheetOptions(0.82)} />
        <Stack.Screen name="crag-overview" />
        <Stack.Screen name="history" options={sheetOptions(0.92)} />
        <Stack.Screen name="feed" />
        <Stack.Screen name="climbers" options={sheetOptions(0.92)} />
        <Stack.Screen name="climber/[climberId]" options={sheetOptions(0.92)} />
        <Stack.Screen name="setup" />
        <Stack.Screen name="legal" />
        <Stack.Screen name="activity/[activityId]" options={sheetOptions(0.92)} />
      </Stack>
      {Platform.OS === 'ios' ? (
        // iOS form sheets are native modals; this keeps the toast above them.
        <FullWindowOverlay>
          <UndoToast />
        </FullWindowOverlay>
      ) : (
        <UndoToast />
      )}
    </View>
  );
}

/** Opens first-time setup once per launch for a climber who has not finished it. */
function SetupPrompt() {
  const router = useRouter();
  const { userId, needsSetup } = useAccount();
  const asked = useRef<string | null>(null);

  useEffect(() => {
    if (!needsSetup || asked.current === userId) return;
    asked.current = userId;
    router.push('/setup');
  }, [needsSetup, userId, router]);

  return null;
}

function SQLiteSocialProvider({ children }: { children: React.ReactNode }) {
  const sqlite = useSQLiteContext();
  const persistence = useMemo(() => createSQLiteSocialPersistence(sqlite), [sqlite]);
  return <SocialProvider persistence={persistence}>{children}</SocialProvider>;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_800ExtraBold,
    IBMPlexMono_500Medium,
    IBMPlexMono_600SemiBold,
  });

  // The app mounts behind the launch screen once its line is drawn, so loading cannot stutter it.
  const [launched, setLaunched] = useState(false);
  const onLaunchSettled = useCallback(() => setLaunched(true), []);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <GestureHandlerRootView style={styles.container}>
      <SafeAreaProvider>
        <ThemeProvider>
          {launched ? (
            <SQLiteProvider databaseName={DB_NAME}>
              <DatabaseGate>
                <AppStateProvider>
                  <AccountProvider>
                    <CommunityProvider>
                      <SharingProvider>
                        <SQLiteSocialProvider>
                          <RootNavigator />
                          <SetupPrompt />
                        </SQLiteSocialProvider>
                      </SharingProvider>
                    </CommunityProvider>
                  </AccountProvider>
                </AppStateProvider>
              </DatabaseGate>
            </SQLiteProvider>
          ) : null}
          <LaunchScreen onSettled={onLaunchSettled} />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});

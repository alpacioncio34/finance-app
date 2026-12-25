import {
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';
import { InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';

import { Text } from '@/components/ui';
import { db, initDb } from '@/lib/db';
import { initPrefs } from '@/lib/prefs';
import { font, space, useScheme, useTheme } from '@/lib/theme';

/** Opening a form directly (a refresh or a link on the web) puts the tabs behind it. */
export const unstable_settings = { initialRouteName: '(tabs)' };

export default function RootLayout() {
  const scheme = useScheme();
  const t = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
  });
  // The saved data is read from the device once, before any screen asks for it
  const [dataReady, setDataReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  useEffect(() => {
    initPrefs()
      .then(initDb)
      .then(() => setDataReady(true))
      .catch((e) => setLoadError(e instanceof Error ? e.message : String(e)));
  }, []);

  // The app can stay open for days: add repeating transactions when it comes back to the front
  useEffect(() => {
    if (!dataReady) return;
    const sub = AppState.addEventListener('change', (state) => {
      // If this fails, it is tried again the next time
      if (state === 'active') db.addDueTransactions().catch(() => undefined);
    });
    return () => sub.remove();
  }, [dataReady]);

  // Escape closes a form on the web and desktop
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && router.canDismiss()) router.dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // If the fonts can't be loaded, carry on with the system font rather than a blank screen
  if (!fontsLoaded && !fontError) return null;

  if (loadError) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.sm, backgroundColor: t.bg }}>
        <Text variant="heading">Couldn&apos;t open your saved data.</Text>
        <Text variant="caption">Nothing was deleted. Close the app and open it again.</Text>
        <Text variant="caption">{loadError}</Text>
      </View>
    );
  }

  return (
    <ThemeProvider
      value={{ ...base, colors: { ...base.colors, background: t.bg, card: t.card, text: t.text, border: t.border, primary: t.accent } }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {!dataReady ? (
        <View style={{ flex: 1, backgroundColor: t.bg }} />
      ) : (
        <Stack screenOptions={{ headerShadowVisible: false, headerTitleStyle: { fontFamily: font.display }, headerStyle: { backgroundColor: t.bg }, headerTintColor: t.text }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="transaction-form" options={{ presentation: 'modal', title: 'Transaction' }} />
          <Stack.Screen name="account-form" options={{ presentation: 'modal', title: 'Account' }} />
          <Stack.Screen name="budget-form" options={{ presentation: 'modal', title: 'Budget' }} />
          <Stack.Screen name="category-form" options={{ presentation: 'modal', title: 'Category' }} />
          <Stack.Screen name="settings" options={{ presentation: 'modal', title: 'Settings' }} />
          <Stack.Screen name="categories" options={{ presentation: 'modal', title: 'Categories' }} />
          <Stack.Screen name="recurring" options={{ presentation: 'modal', title: 'Repeating transactions' }} />
        </Stack>
      )}
    </ThemeProvider>
  );
}

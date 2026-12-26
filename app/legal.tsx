import React, { useCallback } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SheetHeader } from '../src/components/ui/SheetHeader';
import { LEGAL_UPDATED, PRIVACY, TERMS, type LegalSection } from '../src/data/legal';
import { useTheme } from '../src/theme/ThemeProvider';
import { m3Typography, primitives } from '../src/theme/tokens';

/** Terms of use and privacy summary. Open with /legal. */
export default function LegalScreen() {
  const { colorScheme, scrollRate } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  // A link can open this with no screen underneath; Back would leave the app.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (router.canGoBack()) return false;
        router.replace('/');
        return true;
      });
      return () => sub.remove();
    }, [router]),
  );

  const group = (heading: string, sections: readonly LegalSection[]) => (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={[m3Typography.titleLarge, { color: colorScheme.onSurface }]}>
        {heading}
      </Text>
      {sections.map((s) => (
        <View key={s.title} style={styles.section}>
          <Text style={[m3Typography.titleMedium, { color: colorScheme.onSurface }]}>{s.title}</Text>
          <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurfaceVariant }]}>{s.body}</Text>
        </View>
      ))}
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colorScheme.surface, paddingTop: insets.top }]}>
      <SheetHeader label="Terms and privacy" onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))} showHandle={false} glass={false} />
      <ScrollView
        decelerationRate={scrollRate}
        contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + primitives.spacing.xl }]}
      >
        <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>
          Draft of {LEGAL_UPDATED}
        </Text>
        {group('Terms of use', TERMS)}
        {group('Privacy', PRIVACY)}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: {
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.md,
    gap: primitives.spacing.xl,
  },
  group: { gap: primitives.spacing.md },
  section: { gap: primitives.spacing.xs },
});

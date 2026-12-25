import React, { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives, typography } from '../../theme/tokens';
import { SpecStrip } from './Primitives';

export type PosterImageKey =
  | 'hero-cebu'
  | 'cantabaco'
  | 'poog'
  | 'mansorela'
  | 'danao';

export const POSTER_IMAGES: Record<PosterImageKey, ImageSource> = {
  'hero-cebu': require('../../../assets/images/hero-cebu.webp') as ImageSource,
  cantabaco: require('../../../assets/images/cantabaco.webp') as ImageSource,
  poog: require('../../../assets/images/poog.webp') as ImageSource,
  mansorela: require('../../../assets/images/mansorela.webp') as ImageSource,
  danao: require('../../../assets/images/danao.webp') as ImageSource,
};

export function posterKeyForCrag(cragId: string): PosterImageKey {
  if (
    cragId === 'cantabaco' ||
    cragId === 'poog' ||
    cragId === 'mansorela' ||
    cragId === 'danao'
  ) {
    return cragId;
  }
  return 'hero-cebu';
}

export interface PosterHeaderProps {
  imageKey: PosterImageKey;
  kicker?: string;
  /** Primary headline line (rendered in tokenized onPoster white) */
  title: string;
  /** Optional second line or accented word rendered in safety orange */
  accentLine?: string;
  /** Mono uppercase spec items rendered along the bottom edge */
  specs?: string[];
  /** Optional controls placed in the top bar (e.g. back button, OfflinePill, toggles) */
  topLeft?: React.ReactNode;
  topRight?: React.ReactNode;
  /** Optional extra row rendered beneath the title/specs inside the poster */
  children?: React.ReactNode;
  minHeight?: number;
}

export function PosterHeader({
  imageKey,
  kicker,
  title,
  accentLine,
  specs,
  topLeft,
  topRight,
  children,
  minHeight = 248,
}: PosterHeaderProps) {
  const insets = useSafeAreaInsets();
  const { colorScheme, tokens } = useTheme();

  // Keep status bar legible over dark photography only while this screen is focused.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      return () => setStatusBarStyle(tokens.isDark ? 'light' : 'dark');
    }, [tokens.isDark]),
  );

  return (
    <View
      style={[
        styles.container,
        {
          minHeight: minHeight + insets.top,
          backgroundColor: primitives.basalt[950],
          borderBottomColor: colorScheme.outlineVariant,
        },
      ]}
    >
      <Image
        source={POSTER_IMAGES[imageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={0}
        cachePolicy="memory-disk"
      />
      {/* Tokenized dark scrims for guaranteed WCAG AA legibility over foliage/rock */}
      <View
        style={[StyleSheet.absoluteFill, { backgroundColor: colorScheme.scrimTop }]}
        pointerEvents="none"
      />
      <View
        style={[styles.scrimBottom, { backgroundColor: colorScheme.scrimBottom }]}
        pointerEvents="none"
      />

      <View style={[styles.inner, { paddingTop: insets.top + primitives.spacing.md }]}>
        {topLeft || topRight ? (
          <View style={styles.topBar}>
            <View style={styles.topSlot}>{topLeft}</View>
            <View style={styles.topSlotRight}>{topRight}</View>
          </View>
        ) : null}

        <View style={styles.headlineBlock}>
          {kicker ? (
            <Text style={[m3Typography.labelSmall, styles.kicker, { color: colorScheme.onPosterVariant }]}>
              {kicker}
            </Text>
          ) : null}
          <Text
            style={[typography.displayHero, { color: colorScheme.onPoster }]}
            accessibilityRole="header"
          >
            {title}
            {accentLine ? (
              <>
                {'\n'}
                <Text style={{ color: primitives.signal[500] }}>{accentLine}</Text>
              </>
            ) : null}
          </Text>
          {specs && specs.length > 0 ? (
            <SpecStrip items={specs} onDarkPoster style={styles.spec} />
          ) : null}
          {children ? <View style={styles.extra}>{children}</View> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
    borderBottomWidth: 1,
  },
  scrimBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '64%',
  },
  inner: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: primitives.spacing.lg,
    paddingBottom: primitives.spacing.xl,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
  },
  topSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
  },
  topSlotRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
  },
  headlineBlock: {
    marginTop: primitives.spacing.xl,
  },
  kicker: {
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: primitives.spacing.xs,
  },
  spec: {
    marginTop: primitives.spacing.md,
  },
  extra: {
    marginTop: primitives.spacing.md,
  },
});

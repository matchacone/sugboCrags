import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { primitives, typography } from '../../theme/tokens';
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
  /** Primary uppercase headline line (rendered in headline white) */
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
  minHeight = 250,
}: PosterHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { minHeight: minHeight + insets.top }]}>
      <Image
        source={POSTER_IMAGES[imageKey]}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={0}
        cachePolicy="memory-disk"
      />
      {/* Matte dark scrim for guaranteed WCAG AA legibility over foliage/rock */}
      <View style={[StyleSheet.absoluteFill, styles.scrimBase]} pointerEvents="none" />
      <View style={styles.scrimBottom} pointerEvents="none" />

      <View style={[styles.inner, { paddingTop: insets.top + primitives.spacing.md }]}>
        {topLeft || topRight ? (
          <View style={styles.topBar}>
            <View style={styles.topSlot}>{topLeft}</View>
            <View style={styles.topSlotRight}>{topRight}</View>
          </View>
        ) : null}

        <View style={styles.headlineBlock}>
          {kicker ? (
            <Text style={[typography.microLabel, styles.kicker]}>{kicker}</Text>
          ) : null}
          <Text style={[typography.displayHero, styles.title]}>
            {title}
            {accentLine ? (
              <>
                {'\n'}
                <Text style={styles.accent}>{accentLine}</Text>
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
    backgroundColor: primitives.basalt[950],
    overflow: 'hidden',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(226, 225, 218, 0.12)',
  },
  scrimBase: {
    backgroundColor: 'rgba(10, 10, 10, 0.42)',
  },
  scrimBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '62%',
    backgroundColor: 'rgba(10, 10, 10, 0.56)',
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
    color: primitives.chalk[200],
    marginBottom: primitives.spacing.xs,
  },
  title: {
    color: primitives.chalk[100],
  },
  accent: {
    color: primitives.signal[500],
  },
  spec: {
    marginTop: primitives.spacing.md,
  },
  extra: {
    marginTop: primitives.spacing.md,
  },
});

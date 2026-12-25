import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AtSign,
  Building2,
  CalendarCheck,
  Copy,
  ExternalLink,
  Globe,
  Info,
  MapPin,
  Navigation,
  Plus,
} from 'lucide-react-native';
import { GYMS, PHILIPPINES } from '../src/data';
import type { GymDiscipline, GymStatus } from '../src/data/schema';
import { ALL_GYMS, type DirectoryGym } from '../src/components/field/NationwideGyms';
import { GYM_STATUS_LABEL } from '../src/components/field/GymsList';
import {
  SourceLink,
  instagramUrl,
  isHttpUrl,
  openDirections,
  openLink,
  urlHost,
} from '../src/components/field/parts';
import {
  ElevatedCard,
  FilledButton,
  FilledTonalButton,
  IconButton,
  StateView,
} from '../src/components/ui/M3';
import { SheetHeader, SHEET_HEADER_HEIGHT } from '../src/components/ui/SheetHeader';
import { useAppState } from '../src/state/AppState';
import { useTheme } from '../src/theme/ThemeProvider';
import { TOUCH_TARGET_MIN } from '../src/theme/layout';
import { m3Shape } from '../src/theme/shape';
import { m3Typography, primitives, typography, type M3ColorScheme } from '../src/theme/tokens';

const DISCIPLINE_LABEL: Record<GymDiscipline, string> = {
  bouldering: 'Bouldering',
  'top-rope': 'Top-rope',
  lead: 'Lead',
};

function statusTone(status: GymStatus, colorScheme: M3ColorScheme) {
  if (status === 'open') {
    return {
      bg: colorScheme.secondaryContainer,
      fg: colorScheme.onSecondaryContainer,
      dot: colorScheme.secondary,
    };
  }
  if (status === 'coming-soon') {
    return {
      bg: colorScheme.tertiaryContainer,
      fg: colorScheme.onTertiaryContainer,
      dot: colorScheme.tertiary,
    };
  }
  return {
    bg: colorScheme.errorContainer,
    fg: colorScheme.onErrorContainer,
    dot: colorScheme.error,
  };
}

function deduplicateSources(gym: DirectoryGym): string[] {
  const channelHosts = new Set<string>();
  if (gym.websiteUrl) channelHosts.add(urlHost(gym.websiteUrl).toLowerCase());
  if (gym.instagramHandle) channelHosts.add('instagram.com');

  const unique = gym.sources.filter((src) => {
    if (!isHttpUrl(src)) return true;
    return !channelHosts.has(urlHost(src).toLowerCase());
  });
  return unique.length > 0 ? unique : gym.sources;
}

export default function GymScreen() {
  const { gymId } = useLocalSearchParams<{ gymId?: string }>();
  const router = useRouter();
  const { scrollRate, colorScheme, showToast } = useTheme();
  const { gymSessions } = useAppState();
  const insets = useSafeAreaInsets();
  const gym = ALL_GYMS.find((entry) => entry.id === gymId);

  const gymHistory = useMemo(() => {
    if (!gym) return null;
    const matching = gymSessions
      .filter((s) => s.gymId === gym.id)
      .sort((a, b) => b.dateIso.localeCompare(a.dateIso));
    if (matching.length === 0) return null;
    return { count: matching.length, lastDate: matching[0]!.dateIso };
  }, [gym, gymSessions]);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const copyAddress = async (address: string) => {
    try {
      await Clipboard.setStringAsync(address);
      showToast({ message: 'Address copied' });
    } catch {
      showToast({ message: 'Could not copy address.' });
    }
  };

  const openChannel = async (url: string) => {
    if (!(await openLink(url))) {
      showToast({ message: 'Could not open that link.' });
    }
  };

  if (!gym) {
    return (
      <View style={[styles.sheet, { backgroundColor: colorScheme.surfaceContainerLow }]}>
        <SheetHeader label="Gym details" onClose={close} />
        <View
          style={[
            styles.emptyWrap,
            { paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.lg },
          ]}
        >
          <StateView
            variant="empty"
            icon={<Building2 size={22} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />}
            title="This gym is no longer in the directory."
            description="Check the Explore tab for updated gyms."
          />
        </View>
      </View>
    );
  }

  const tone = statusTone(gym.status, colorScheme);
  const sources = deduplicateSources(gym);
  const lastReviewed = GYMS.gyms.some((g) => g.id === gym.id)
    ? GYMS.lastReviewed
    : PHILIPPINES.lastReviewed;
  const metaLine = [
    gym.city,
    gym.region,
    gym.confidence ? `Source confidence: ${gym.confidence}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
    .toUpperCase();

  return (
    <View style={[styles.sheet, { backgroundColor: colorScheme.surfaceContainerLow }]}>
      <SheetHeader label="Gym details" onClose={close} />
      <ScrollView
        decelerationRate={scrollRate}
        nestedScrollEnabled
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.lg,
            paddingBottom: insets.bottom + primitives.spacing.xxl,
          },
        ]}
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
      >
        {/* Hero Header */}
        <View style={styles.hero}>
          <View style={styles.statusRow}>
            <View style={[styles.statusPill, { backgroundColor: tone.bg }]}>
              <View style={[styles.statusDot, { backgroundColor: tone.dot }]} />
              <Text
                testID={`gym-status-${gym.id}`}
                style={[m3Typography.labelMedium, { color: tone.fg }]}
              >
                {GYM_STATUS_LABEL[gym.status]}
              </Text>
            </View>
            {gym.disciplines.map((d) => (
              <View
                key={d}
                style={[
                  styles.disciplinePill,
                  {
                    backgroundColor: colorScheme.surfaceContainerHigh,
                    borderColor: colorScheme.outlineVariant,
                  },
                ]}
              >
                <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurfaceVariant }]}>
                  {DISCIPLINE_LABEL[d]}
                </Text>
              </View>
            ))}
          </View>

          <Text
            accessibilityRole="header"
            style={[m3Typography.headlineSmall, { color: colorScheme.onSurface }]}
          >
            {gym.name}
          </Text>

          <Text
            testID={`gym-detail-${gym.id}`}
            style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]}
          >
            {metaLine}
          </Text>
        </View>

        {/* Primary Action Row */}
        <View style={styles.primaryActions}>
          <FilledButton
            testID="gym-log-session"
            label="Log session"
            compact
            icon={<Plus size={18} strokeWidth={2.2} color={colorScheme.onPrimary} />}
            onPress={() =>
              router.push({ pathname: '/entry/gym-session', params: { gymId: gym.id } })
            }
            style={styles.primaryActionBtn}
          />
          <FilledTonalButton
            testID="gym-directions"
            label="Directions"
            tone="surface"
            compact
            icon={<Navigation size={16} strokeWidth={2} color={colorScheme.onSurface} />}
            onPress={() => void openDirections(gym.googleMapsQuery, showToast)}
            style={styles.primaryActionBtn}
          />
        </View>

        {/* External Channels (Website / Instagram) */}
        {gym.instagramHandle || gym.websiteUrl ? (
          <View style={styles.channelsRow}>
            {gym.instagramHandle ? (
              <Pressable
                testID="gym-instagram"
                accessibilityRole="link"
                accessibilityLabel={`Instagram ${gym.instagramHandle}`}
                onPress={() => void openChannel(instagramUrl(gym.instagramHandle!))}
                style={({ pressed }) => [
                  styles.channelPill,
                  {
                    borderColor: colorScheme.outlineVariant,
                    backgroundColor: pressed
                      ? colorScheme.surfaceContainerHighest
                      : colorScheme.surfaceContainer,
                  },
                ]}
              >
                <AtSign size={14} strokeWidth={1.8} color={colorScheme.onSurfaceVariant} />
                <Text
                  style={[m3Typography.labelMedium, { color: colorScheme.onSurface }]}
                  numberOfLines={1}
                >
                  {gym.instagramHandle.replace(/^@/, '')}
                </Text>
                <ExternalLink size={12} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
              </Pressable>
            ) : null}
            {gym.websiteUrl ? (
              <Pressable
                testID="gym-website"
                accessibilityRole="link"
                accessibilityLabel={`Website ${urlHost(gym.websiteUrl)}`}
                onPress={() => void openChannel(gym.websiteUrl!)}
                style={({ pressed }) => [
                  styles.channelPill,
                  {
                    borderColor: colorScheme.outlineVariant,
                    backgroundColor: pressed
                      ? colorScheme.surfaceContainerHighest
                      : colorScheme.surfaceContainer,
                  },
                ]}
              >
                <Globe size={14} strokeWidth={1.8} color={colorScheme.onSurfaceVariant} />
                <Text
                  style={[m3Typography.labelMedium, { color: colorScheme.onSurface }]}
                  numberOfLines={1}
                >
                  {urlHost(gym.websiteUrl)}
                </Text>
                <ExternalLink size={12} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* Personal Gym Session History */}
        {gymHistory ? (
          <View
            testID="gym-user-activity"
            style={[
              styles.historyBanner,
              {
                backgroundColor: colorScheme.primaryContainer,
                borderColor: colorScheme.outlineVariant,
              },
            ]}
          >
            <CalendarCheck size={18} strokeWidth={1.8} color={colorScheme.onPrimaryContainer} />
            <Text style={[m3Typography.labelLarge, { color: colorScheme.onPrimaryContainer }]}>
              {gymHistory.count} {gymHistory.count === 1 ? 'session' : 'sessions'} logged
            </Text>
            <Text
              style={[
                m3Typography.bodySmall,
                styles.historyDate,
                { color: colorScheme.onPrimaryContainer },
              ]}
            >
              Last {gymHistory.lastDate}
            </Text>
          </View>
        ) : null}

        {/* About & Location Info Card */}
        <ElevatedCard
          style={[styles.infoCard, { backgroundColor: colorScheme.surfaceContainer }]}
        >
          {gym.description ? (
            <View style={styles.cardSection}>
              <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurfaceVariant }]}>
                About
              </Text>
              <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurface }]}>
                {gym.description}
              </Text>
            </View>
          ) : null}

          {gym.description ? (
            <View style={[styles.divider, { backgroundColor: colorScheme.outlineVariant }]} />
          ) : null}

          <View style={styles.locationRow}>
            <View
              style={[
                styles.locationIconWrap,
                { backgroundColor: colorScheme.surfaceContainerHigh },
              ]}
            >
              <MapPin size={18} strokeWidth={1.8} color={colorScheme.primary} />
            </View>
            <View style={styles.locationText}>
              {gym.locationSummary ? (
                <Text style={[m3Typography.titleSmall, { color: colorScheme.onSurface }]}>
                  {gym.locationSummary}
                </Text>
              ) : null}
              <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurfaceVariant }]}>
                {gym.address}
              </Text>
              {gym.approxLocation && gym.approxLocation.precision !== 'venue' ? (
                <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>
                  Approximate map pin — use the address for directions.
                </Text>
              ) : null}
            </View>
            <IconButton
              testID="gym-copy-address"
              variant="tonal"
              accessibilityLabel="Copy gym address"
              icon={<Copy size={18} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />}
              onPress={() => void copyAddress(gym.address)}
            />
          </View>
        </ElevatedCard>

        {/* Quiet Advisory Note */}
        <View style={styles.advisoryRow}>
          <Info size={15} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
          <Text style={[m3Typography.bodySmall, styles.advisoryText, { color: colorScheme.onSurfaceVariant }]}>
            {gym.status === 'open'
              ? 'Check with the gym for current hours and prices.'
              : 'Confirm availability with the gym before travelling.'}
          </Text>
        </View>

        {/* Quiet Deduplicated Sources Footer */}
        {sources.length > 0 ? (
          <View style={[styles.sourcesFooter, { borderTopColor: colorScheme.outlineVariant }]}>
            <View style={styles.sourcesHead}>
              <Text style={[m3Typography.labelSmall, { color: colorScheme.onSurfaceVariant }]}>
                Sources
              </Text>
              <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>
                Last reviewed {lastReviewed}
              </Text>
            </View>
            <View style={styles.sourcesRow}>
              {sources.map((src) =>
                isHttpUrl(src) ? (
                  <SourceLink
                    key={src}
                    label={urlHost(src)}
                    url={src}
                    accessibilityLabel={`Source: ${urlHost(src)}`}
                  />
                ) : (
                  <Text
                    key={src}
                    style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}
                  >
                    {src}
                  </Text>
                ),
              )}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  emptyWrap: { paddingHorizontal: primitives.spacing.lg },
  content: {
    paddingHorizontal: primitives.spacing.lg,
    gap: primitives.spacing.lg,
  },
  hero: {
    gap: primitives.spacing.sm,
  },
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: primitives.spacing.xs,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: primitives.spacing.md,
    paddingVertical: 5,
    ...m3Shape.full,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  disciplinePill: {
    paddingHorizontal: primitives.spacing.sm + 2,
    paddingVertical: 4,
    borderWidth: 1,
    ...m3Shape.small,
  },
  primaryActions: {
    flexDirection: 'row',
    gap: primitives.spacing.sm,
  },
  primaryActionBtn: {
    flex: 1,
  },
  channelsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.spacing.sm,
  },
  channelPill: {
    minHeight: TOUCH_TARGET_MIN - 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: primitives.spacing.md,
    borderWidth: 1,
    ...m3Shape.full,
  },
  historyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.md,
    borderWidth: 1,
    ...m3Shape.large,
  },
  historyDate: {
    marginLeft: 'auto',
    opacity: 0.85,
  },
  infoCard: {
    gap: primitives.spacing.md,
  },
  cardSection: {
    gap: primitives.spacing.xs,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: primitives.spacing.md,
  },
  locationIconWrap: {
    width: 36,
    height: 36,
    ...m3Shape.medium,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  locationText: {
    flex: 1,
    gap: 3,
  },
  advisoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.xs,
  },
  advisoryText: {
    flex: 1,
  },
  sourcesFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: primitives.spacing.md,
    gap: primitives.spacing.sm,
  },
  sourcesHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
  },
  sourcesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: primitives.spacing.sm,
  },
});

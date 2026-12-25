import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  Info,
  MapPin,
  Mountain,
  Navigation,
  Plus,
} from 'lucide-react-native';
import { getCrag, PHILIPPINES } from '../src/data';
import type { RegionalCrag } from '../src/data/schema';
import {
  SourceLink,
  isHttpUrl,
  openDirections,
  urlHost,
} from '../src/components/field/parts';
import {
  ElevatedCard,
  FilledButton,
  FilledTonalButton,
  StateView,
} from '../src/components/ui/M3';
import { SheetHeader, SHEET_HEADER_HEIGHT } from '../src/components/ui/SheetHeader';
import { useTheme } from '../src/theme/ThemeProvider';
import { m3Shape } from '../src/theme/shape';
import { m3Typography, primitives, typography, type M3ColorScheme } from '../src/theme/tokens';

const STATUS_LABEL: Record<RegionalCrag['status'], string> = {
  active: 'Active',
  unknown: 'Unverified',
  closed: 'Closed',
};

const DISCIPLINE_LABEL: Record<RegionalCrag['disciplines'][number], string> = {
  sport: 'Sport',
  trad: 'Trad',
  bouldering: 'Bouldering',
  dws: 'DWS',
  multipitch: 'Multi-pitch',
};

function cragStatusTone(status: RegionalCrag['status'], colorScheme: M3ColorScheme) {
  if (status === 'active') {
    return {
      bg: colorScheme.secondaryContainer,
      fg: colorScheme.onSecondaryContainer,
      dot: colorScheme.secondary,
    };
  }
  return {
    bg: colorScheme.errorContainer,
    fg: colorScheme.onErrorContainer,
    dot: colorScheme.error,
  };
}

export default function CragOverviewScreen() {
  const { cragId } = useLocalSearchParams<{ cragId?: string }>();
  const router = useRouter();
  const { scrollRate, colorScheme, showToast } = useTheme();
  const insets = useSafeAreaInsets();
  const crag = PHILIPPINES.crags.find((entry) => entry.id === cragId);
  const fullCrag = !crag && cragId ? getCrag(cragId) : undefined;

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  if (fullCrag) {
    return (
      <View style={[styles.sheet, { backgroundColor: colorScheme.surfaceContainerLow }]}>
        <SheetHeader label="Crag details" onClose={close} />
        <View
          style={[
            styles.emptyWrap,
            { paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.lg },
          ]}
        >
          <StateView
            variant="empty"
            icon={<Mountain size={22} strokeWidth={1.75} color={colorScheme.primary} />}
            title={fullCrag.name}
            description="This crag has a full offline guidebook with sectors, routes, and topos."
            actionLabel="Open full guide"
            actionTestID="overview-open-full-guide"
            onAction={() =>
              router.replace({ pathname: '/crag/[cragId]', params: { cragId: fullCrag.id } })
            }
          />
        </View>
      </View>
    );
  }

  if (!crag) {
    return (
      <View style={[styles.sheet, { backgroundColor: colorScheme.surfaceContainerLow }]}>
        <SheetHeader label="Crag details" onClose={close} />
        <View
          style={[
            styles.emptyWrap,
            { paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.lg },
          ]}
        >
          <StateView
            variant="empty"
            icon={<Mountain size={22} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />}
            title="This crag is no longer in the directory."
            description="Check the Explore tab for updated crags."
          />
        </View>
      </View>
    );
  }

  const tone = cragStatusTone(crag.status, colorScheme);
  const isCaution = crag.status !== 'active';
  const whereLine = [crag.municipality, crag.province, crag.region]
    .filter(Boolean)
    .join(' · ')
    .toUpperCase();
  const mapsQuery = `${crag.name} ${crag.province} Philippines`;
  const rockLabel = crag.rockType
    ? crag.rockType.charAt(0).toUpperCase() + crag.rockType.slice(1)
    : undefined;

  return (
    <View style={[styles.sheet, { backgroundColor: colorScheme.surfaceContainerLow }]}>
      <SheetHeader label="Crag details" onClose={close} />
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
          <View style={styles.badgeRow}>
            <View style={[styles.statusPill, { backgroundColor: tone.bg }]}>
              <View style={[styles.statusDot, { backgroundColor: tone.dot }]} />
              <Text
                testID={`overview-crag-status-${crag.id}`}
                style={[m3Typography.labelMedium, { color: tone.fg }]}
              >
                {STATUS_LABEL[crag.status]}
              </Text>
            </View>
            <View
              style={[
                styles.metaPill,
                {
                  backgroundColor: colorScheme.surfaceContainerHigh,
                  borderColor: colorScheme.outlineVariant,
                },
              ]}
            >
              <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurfaceVariant }]}>
                Overview · {crag.confidence} confidence
              </Text>
            </View>
          </View>

          <Text
            accessibilityRole="header"
            style={[m3Typography.headlineSmall, { color: colorScheme.onSurface }]}
          >
            {crag.name}
          </Text>

          <Text
            testID={`overview-crag-where-${crag.id}`}
            style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]}
          >
            {whereLine}
          </Text>

          {/* Disciplines / Rock / Route estimate */}
          <View style={styles.specChips}>
            {crag.disciplines.map((d) => (
              <View
                key={d}
                style={[
                  styles.metaPill,
                  {
                    backgroundColor: colorScheme.surfaceContainerHigh,
                    borderColor: colorScheme.outlineVariant,
                  },
                ]}
              >
                <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurface }]}>
                  {DISCIPLINE_LABEL[d]}
                </Text>
              </View>
            ))}
            {rockLabel ? (
              <View
                style={[
                  styles.metaPill,
                  {
                    backgroundColor: colorScheme.surfaceContainerHigh,
                    borderColor: colorScheme.outlineVariant,
                  },
                ]}
              >
                <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurfaceVariant }]}>
                  {rockLabel}
                </Text>
              </View>
            ) : null}
            {crag.approxRouteCount ? (
              <View
                style={[
                  styles.metaPill,
                  {
                    backgroundColor: colorScheme.surfaceContainerHigh,
                    borderColor: colorScheme.outlineVariant,
                  },
                ]}
              >
                <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurfaceVariant }]}>
                  {crag.approxRouteCount}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Primary Action Row */}
        <View style={styles.primaryActions}>
          <FilledButton
            testID="overview-crag-log"
            label="Log visit"
            compact
            icon={<Plus size={18} strokeWidth={2.2} color={colorScheme.onPrimary} />}
            onPress={() =>
              router.push({ pathname: '/entry/new', params: { kind: 'visit', cragId: crag.id } })
            }
            style={styles.primaryActionBtn}
          />
          <FilledTonalButton
            testID="overview-crag-directions"
            label="Directions"
            tone="surface"
            compact
            icon={<Navigation size={16} strokeWidth={2} color={colorScheme.onSurface} />}
            onPress={() => void openDirections(mapsQuery, showToast)}
            style={styles.primaryActionBtn}
          />
        </View>

        {/* Full Access & Fees Advisory (never truncated) */}
        {crag.accessNotes ? (
          <View
            testID="overview-crag-access"
            style={[
              styles.accessCard,
              {
                backgroundColor: isCaution
                  ? colorScheme.errorContainer
                  : colorScheme.surfaceContainerHigh,
                borderColor: isCaution ? colorScheme.error : colorScheme.outlineVariant,
              },
            ]}
          >
            <View style={styles.accessHead}>
              {isCaution ? (
                <AlertTriangle size={18} strokeWidth={1.8} color={colorScheme.onErrorContainer} />
              ) : (
                <Info size={18} strokeWidth={1.8} color={colorScheme.primary} />
              )}
              <Text
                accessibilityRole="header"
                style={[
                  m3Typography.titleSmall,
                  { color: isCaution ? colorScheme.onErrorContainer : colorScheme.onSurface },
                ]}
              >
                {isCaution ? 'Access advisory' : 'Access & fees'}
              </Text>
            </View>
            <Text
              style={[
                m3Typography.bodyMedium,
                {
                  color: isCaution ? colorScheme.onErrorContainer : colorScheme.onSurfaceVariant,
                },
              ]}
            >
              {crag.accessNotes}
            </Text>
          </View>
        ) : null}

        {/* About & Location Info Card */}
        <ElevatedCard
          style={[styles.infoCard, { backgroundColor: colorScheme.surfaceContainer }]}
        >
          <View style={styles.cardSection}>
            <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurfaceVariant }]}>
              About
            </Text>
            <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurface }]}>
              {crag.summary}
            </Text>
          </View>

          {crag.alternateNames.length > 0 ? (
            <>
              <View style={[styles.divider, { backgroundColor: colorScheme.outlineVariant }]} />
              <View style={styles.cardSection}>
                <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurfaceVariant }]}>
                  Also known as
                </Text>
                <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurfaceVariant }]}>
                  {crag.alternateNames.join(' · ')}
                </Text>
              </View>
            </>
          ) : null}

          <View style={[styles.divider, { backgroundColor: colorScheme.outlineVariant }]} />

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
              <Text style={[m3Typography.titleSmall, { color: colorScheme.onSurface }]}>
                {[crag.municipality, crag.province].filter(Boolean).join(', ')}
              </Text>
              <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>
                {crag.approxLocation && crag.approxLocation.precision !== 'venue'
                  ? `Approximate ${crag.approxLocation.precision}-level pin. Verify local directions and route topos from cited sources before climbing.`
                  : 'Overview entry — see cited guidebooks and local communities for full route lists.'}
              </Text>
            </View>
          </View>
        </ElevatedCard>

        {/* Quiet Sources Footer */}
        {crag.sources.length > 0 ? (
          <View style={[styles.sourcesFooter, { borderTopColor: colorScheme.outlineVariant }]}>
            <View style={styles.sourcesHead}>
              <Text style={[m3Typography.labelSmall, { color: colorScheme.onSurfaceVariant }]}>
                Sources
              </Text>
              <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>
                Last reviewed {PHILIPPINES.lastReviewed}
              </Text>
            </View>
            <View style={styles.sourcesRow}>
              {crag.sources.map((src) =>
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
  badgeRow: {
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
  specChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.spacing.xs,
    marginTop: 2,
  },
  metaPill: {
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
  accessCard: {
    padding: primitives.spacing.lg,
    borderWidth: 1,
    ...m3Shape.large,
    gap: primitives.spacing.sm,
  },
  accessHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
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

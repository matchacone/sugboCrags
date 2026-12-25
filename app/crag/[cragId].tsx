import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  Car,
  ChevronRight,
  Compass,
  Footprints,
  Navigation,
  ParkingCircle,
  Plane,
  Plus,
  Ticket,
  Wrench,
} from 'lucide-react-native';
import { openDirections, SourceLink, urlHost } from '../../src/components/field/parts';
import { ApproachSketch } from '../../src/components/map/ApproachSketch';
import { GradeDistributionChart } from '../../src/components/routes/GradeDistributionChart';
import {
  ElevatedCard,
  FilledButton,
  FilledTonalButton,
  OutlinedButton,
  StateView,
} from '../../src/components/ui/M3';
import { PosterHeader, posterKeyForCrag } from '../../src/components/ui/PosterHeader';
import { InstrumentButton, OfflinePill } from '../../src/components/ui/Primitives';
import { getCrag } from '../../src/data';
import type { Crag } from '../../src/data/schema';
import { panelsFor } from '../../src/data/topos';
import { formatGrade } from '../../src/lib/grades';
import { bestMonthsLabel, getSeasonStatus, monthLabel } from '../../src/lib/seasonality';
import { useAppState } from '../../src/state/AppState';
import { useTheme } from '../../src/theme/ThemeProvider';
import { m3Shape } from '../../src/theme/shape';
import { m3Typography, primitives, typography } from '../../src/theme/tokens';

let browseCount = 0;

function SeasonCard({ crag }: { crag: Crag }) {
  const { colorScheme } = useTheme();
  const current = new Date().getMonth() + 1;
  const isPrimeNow = getSeasonStatus(crag, current) === 'prime';

  return (
    <ElevatedCard style={styles.cardBlock}>
      <View style={styles.cardHeaderRow}>
        <Text
          accessibilityRole="header"
          style={[m3Typography.titleLarge, { color: colorScheme.onSurface }]}
        >
          Season
        </Text>
        <View
          style={[
            styles.tonePill,
            {
              backgroundColor: isPrimeNow
                ? colorScheme.secondaryContainer
                : colorScheme.surfaceContainerHigh,
            },
          ]}
        >
          <Text
            style={[
              m3Typography.labelSmall,
              {
                color: isPrimeNow
                  ? colorScheme.onSecondaryContainer
                  : colorScheme.onSurfaceVariant,
              },
            ]}
          >
            {isPrimeNow ? 'Prime now' : 'Off-season'}
          </Text>
        </View>
      </View>

      <Text style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]}>
        BEST MONTHS · {bestMonthsLabel(crag.bestMonths).toUpperCase()}
      </Text>

      <View
        style={styles.months}
        accessible
        accessibilityLabel={'Best months ' + crag.bestMonths.map(monthLabel).join(', ')}
      >
        {Array.from({ length: 12 }, (_, i) => {
          const month = i + 1;
          const best = getSeasonStatus(crag, month) === 'prime';
          const isCurrent = month === current;
          return (
            <View key={month} style={styles.month}>
              <View
                testID={'month-' + month}
                style={[
                  styles.tick,
                  {
                    backgroundColor: best
                      ? colorScheme.primary
                      : colorScheme.surfaceContainerHighest,
                  },
                ]}
              />
              <View
                style={[
                  styles.monthLabelWrap,
                  isCurrent && { backgroundColor: colorScheme.primaryContainer },
                ]}
              >
                <Text
                  style={[
                    typography.specMono,
                    {
                      color: isCurrent
                        ? colorScheme.onPrimaryContainer
                        : colorScheme.onSurfaceVariant,
                    },
                  ]}
                >
                  {monthLabel(month).slice(0, 1)}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurfaceVariant }]}>
        {crag.seasonalityNotes}
      </Text>
    </ElevatedCard>
  );
}

export default function CragScreen() {
  const { cragId } = useLocalSearchParams<{ cragId: string }>();
  const crag = getCrag(cragId);
  const router = useRouter();
  const { scrollRate, colorScheme, gradeSystem, showToast } = useTheme();
  const { sent, ready, loadError } = useAppState();
  const insets = useSafeAreaInsets();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!crag) {
    return (
      <View
        style={[
          styles.emptyScreen,
          { backgroundColor: colorScheme.surface, paddingTop: insets.top + primitives.spacing.xl },
        ]}
      >
        <StateView
          variant="empty"
          title="This crag has no offline guide."
          description="Return to the map or list to browse available crags."
          actionLabel="Back to crags"
          onAction={back}
        />
      </View>
    );
  }

  const { access, externalLinks, coordinates, gradeRangeFr, sectors } = crag;
  const total = sectors.reduce((sum, sector) => sum + sector.routes.length, 0);
  const cragSentCount = sectors.reduce(
    (sum, sector) => sum + sector.routes.filter((route) => sent.has(route.id)).length,
    0,
  );
  const progressPct = total > 0 ? Math.round((cragSentCount / total) * 100) : 0;

  const logistics = [
    { label: 'From Cebu City', value: access.fromCebuCity, Icon: Car },
    { label: 'From the airport', value: access.fromAirport, Icon: Plane },
    { label: 'Parking', value: access.parking, Icon: ParkingCircle },
    { label: 'Approach', value: access.approachNotes || crag.approachSummary, Icon: Footprints },
    { label: 'Fees', value: access.accessFeeNotes, Icon: Ticket },
  ].filter((item): item is typeof item & { value: string } => Boolean(item.value));

  const site = externalLinks.officialSiteUrl;

  return (
    <ScrollView
      decelerationRate={scrollRate}
      style={{ backgroundColor: colorScheme.surface }}
      contentContainerStyle={{ paddingBottom: insets.bottom + primitives.spacing.xxl }}
    >
      <PosterHeader
        imageKey={posterKeyForCrag(crag.id)}
        topLeft={
          <InstrumentButton label="Back" testID="crag-back" compact onDarkPoster onPress={back} />
        }
        topRight={<OfflinePill onDarkPoster />}
        kicker={crag.municipality + ' · ' + crag.region}
        title={crag.name}
        specs={[
          `${total} routes`,
          crag.aspect + ' face',
          formatGrade(gradeRangeFr.min, gradeSystem) + '–' + formatGrade(gradeRangeFr.max, gradeSystem),
        ]}
      />

      <View style={styles.content}>
        {/* Quick-Action Bar right under the poster */}
        <View style={styles.quickActions}>
          <FilledButton
            testID="crag-routes"
            label={`Browse ${total} routes`}
            compact
            icon={<Compass size={17} strokeWidth={2} color={colorScheme.onPrimary} />}
            onPress={() =>
              router.push({
                pathname: '/routes',
                params: { cragId: crag.id, search: 'guide-' + ++browseCount },
              })
            }
            style={styles.quickPrimary}
          />
          <View style={styles.quickSecondaryRow}>
            <FilledTonalButton
              testID="crag-directions"
              label="Directions"
              tone="surface"
              compact
              icon={<Navigation size={16} strokeWidth={2} color={colorScheme.onSurface} />}
              onPress={() => void openDirections(coordinates.googleMapsQuery, showToast)}
              style={styles.quickHalf}
            />
            <OutlinedButton
              testID="crag-log-visit"
              label="Log visit"
              compact
              icon={<Plus size={16} strokeWidth={2} color={colorScheme.onSurface} />}
              onPress={() =>
                router.push({
                  pathname: '/entry/new',
                  params: { kind: 'visit', cragId: crag.id },
                })
              }
              style={styles.quickHalf}
            />
          </View>
        </View>

        {/* Coordination / Access Warning Banner */}
        {access.coordinationRequired ? (
          <View
            style={[
              styles.advisory,
              {
                borderColor: colorScheme.error,
                backgroundColor: colorScheme.errorContainer,
              },
            ]}
          >
            <View style={styles.advisoryHead}>
              <AlertTriangle size={18} strokeWidth={1.8} color={colorScheme.onErrorContainer} />
              <Text
                accessibilityRole="header"
                style={[m3Typography.titleSmall, { color: colorScheme.onErrorContainer }]}
              >
                Coordinate before visiting
              </Text>
            </View>
            <Text style={[m3Typography.bodyMedium, { color: colorScheme.onErrorContainer }]}>
              {access.accessAdvisory || access.coordinationContact}
            </Text>
            <Text style={[m3Typography.bodyMedium, { color: colorScheme.onErrorContainer }]}>
              {crag.hardwareNotes}
            </Text>
            {site ? (
              <View style={styles.advisoryLinkRow}>
                <SourceLink label={urlHost(site)} url={site} />
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Summary */}
        <Text style={[m3Typography.bodyLarge, { color: colorScheme.onSurface }]}>
          {crag.summary}
        </Text>

        {/* Personal Send Progress Strip */}
        {ready && !loadError && cragSentCount > 0 ? (
          <ElevatedCard testID="crag-progress-card" style={styles.progressCard}>
            <View style={styles.cardHeaderRow}>
              <Text style={[m3Typography.titleSmall, { color: colorScheme.onSurface }]}>
                Your progress
              </Text>
              <Text style={[typography.specMono, { color: colorScheme.primary }]}>
                {cragSentCount} / {total} SENT ({progressPct}%)
              </Text>
            </View>
            <View
              style={[
                styles.progressTrack,
                { backgroundColor: colorScheme.surfaceContainerHighest },
              ]}
            >
              <View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: colorScheme.primary,
                    width: `${Math.max(progressPct, 4)}%`,
                  },
                ]}
              />
            </View>
          </ElevatedCard>
        ) : null}

        {/* Grouped M3 Sectors Card */}
        <ElevatedCard style={styles.sectorsCard}>
          <View style={styles.sectorsHeader}>
            <Text
              accessibilityRole="header"
              style={[m3Typography.titleLarge, { color: colorScheme.onSurface }]}
            >
              Sectors
            </Text>
            <View
              style={[
                styles.tonePill,
                { backgroundColor: colorScheme.surfaceContainerHigh },
              ]}
            >
              <Text style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]}>
                {sectors.length} TOTAL
              </Text>
            </View>
          </View>

          {sectors.map((sector, index) => {
            const count = sector.routes.filter((route) => sent.has(route.id)).length;
            const hasTopo = panelsFor(sector).length > 0;
            return (
              <Pressable
                key={sector.id}
                accessibilityRole="button"
                testID={'sector-' + sector.id}
                onPress={() =>
                  router.push({
                    pathname: '/crag/[cragId]/[sectorId]',
                    params: { cragId: crag.id, sectorId: sector.id },
                  })
                }
                style={({ pressed }) => [
                  styles.sectorRow,
                  index > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: colorScheme.outlineVariant,
                  },
                  pressed && { backgroundColor: colorScheme.surfaceContainerHigh },
                ]}
              >
                <View style={styles.sectorMain}>
                  <View style={styles.sectorNameRow}>
                    <Text
                      style={[m3Typography.titleMedium, styles.sectorTitle, { color: colorScheme.onSurface }]}
                      numberOfLines={1}
                    >
                      {sector.name}
                    </Text>
                    {hasTopo ? (
                      <View
                        style={[
                          styles.topoBadge,
                          {
                            backgroundColor: colorScheme.surfaceContainerHigh,
                            borderColor: colorScheme.outlineVariant,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            m3Typography.labelSmall,
                            { color: colorScheme.onSurfaceVariant },
                          ]}
                        >
                          TOPO
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  {sector.subtitle ? (
                    <Text
                      style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}
                      numberOfLines={1}
                    >
                      {sector.subtitle}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.sectorMeta}>
                  <Text style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]}>
                    {sector.routes.length} routes
                  </Text>
                  {ready && !loadError && count > 0 ? (
                    <View
                      style={[
                        styles.sentPill,
                        { backgroundColor: colorScheme.secondaryContainer },
                      ]}
                    >
                      <Text
                        style={[
                          m3Typography.labelSmall,
                          { color: colorScheme.onSecondaryContainer },
                        ]}
                      >
                        {count} sent
                      </Text>
                    </View>
                  ) : null}
                </View>

                <ChevronRight size={18} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
              </Pressable>
            );
          })}
        </ElevatedCard>

        {/* Grade Distribution Card */}
        <ElevatedCard style={styles.cardBlock}>
          <View style={styles.sectionHeadingGroup}>
            <Text
              accessibilityRole="header"
              style={[m3Typography.titleLarge, { color: colorScheme.onSurface }]}
            >
              Grade distribution
            </Text>
            <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>
              Tap a grade bar to filter its routes
            </Text>
          </View>
          <GradeDistributionChart crag={crag} />
        </ElevatedCard>

        {/* Season Card */}
        <SeasonCard crag={crag} />

        {/* Hardware & Advisory Card */}
        {!access.coordinationRequired ? (
          <ElevatedCard style={styles.cardBlock}>
            <View style={styles.iconHeadingRow}>
              <Wrench size={18} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
              <Text
                accessibilityRole="header"
                style={[m3Typography.titleLarge, { color: colorScheme.onSurface }]}
              >
                Hardware
              </Text>
            </View>
            <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurface }]}>
              {crag.hardwareNotes}
            </Text>
            {access.accessAdvisory ? (
              <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurfaceVariant }]}>
                {access.accessAdvisory}
              </Text>
            ) : null}
          </ElevatedCard>
        ) : null}

        {/* Getting There Card */}
        <ElevatedCard style={styles.cardBlock}>
          <Text
            accessibilityRole="header"
            style={[m3Typography.titleLarge, { color: colorScheme.onSurface }]}
          >
            Getting there
          </Text>

          <View style={styles.logisticsList}>
            {logistics.map(({ label, value, Icon }, idx) => (
              <View
                key={label}
                style={[
                  styles.logisticsRow,
                  idx > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: colorScheme.outlineVariant,
                    paddingTop: primitives.spacing.md,
                  },
                ]}
              >
                <View
                  style={[
                    styles.logisticsIcon,
                    { backgroundColor: colorScheme.surfaceContainerHigh },
                  ]}
                >
                  <Icon size={16} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
                </View>
                <View style={styles.logisticsText}>
                  <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurfaceVariant }]}>
                    {label}
                  </Text>
                  <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurface }]}>
                    {value}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          <ApproachSketch crag={crag} />

          {coordinates.precision === 'barangay-approx' ? (
            <Text style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]}>
              APPROXIMATE LOCATION · BARANGAY ONLY
            </Text>
          ) : null}
        </ElevatedCard>

        {/* Quiet Attribution Footer */}
        <View style={[styles.attribution, { borderTopColor: colorScheme.outlineVariant }]}>
          <Text style={[m3Typography.labelSmall, { color: colorScheme.onSurfaceVariant }]}>
            Cebu Rock Climbing Community · 2026 Miniguidebook
          </Text>
          {crag.sources.includes('danao-routes-sheet') ? (
            <Text style={[m3Typography.labelSmall, { color: colorScheme.onSurfaceVariant }]}>
              Danao Climbing · Routes sheet
            </Text>
          ) : null}
          {site && !access.coordinationRequired ? (
            <View style={styles.advisoryLinkRow}>
              <SourceLink label={urlHost(site)} url={site} />
            </View>
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  emptyScreen: { flex: 1, paddingHorizontal: primitives.spacing.lg },
  content: {
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.lg,
    gap: primitives.spacing.lg,
  },
  quickActions: {
    gap: primitives.spacing.sm,
  },
  quickPrimary: {
    width: '100%',
  },
  quickSecondaryRow: {
    flexDirection: 'row',
    gap: primitives.spacing.sm,
  },
  quickHalf: {
    flex: 1,
  },
  advisory: {
    ...m3Shape.large,
    borderWidth: 1,
    padding: primitives.spacing.lg,
    gap: primitives.spacing.sm,
  },
  advisoryHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
  },
  advisoryLinkRow: {
    flexDirection: 'row',
    marginTop: primitives.spacing.xs,
  },
  progressCard: {
    gap: primitives.spacing.sm,
  },
  progressTrack: {
    height: 6,
    overflow: 'hidden',
    ...m3Shape.full,
  },
  progressFill: {
    height: '100%',
    ...m3Shape.full,
  },
  cardBlock: {
    gap: primitives.spacing.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
  },
  sectionHeadingGroup: {
    gap: 2,
  },
  iconHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
  },
  tonePill: {
    paddingHorizontal: primitives.spacing.sm + 2,
    paddingVertical: 4,
    ...m3Shape.full,
  },
  sectorsCard: {
    padding: 0,
    overflow: 'hidden',
  },
  sectorsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.lg,
    paddingBottom: primitives.spacing.sm,
    gap: primitives.spacing.sm,
  },
  sectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    minHeight: 64,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.md,
  },
  sectorMain: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  sectorNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
  },
  sectorTitle: {
    flexShrink: 1,
  },
  topoBadge: {
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
    ...m3Shape.extraSmall,
  },
  sectorMeta: {
    alignItems: 'flex-end',
    gap: 4,
  },
  sentPill: {
    paddingHorizontal: primitives.spacing.sm,
    paddingVertical: 2,
    ...m3Shape.full,
  },
  months: {
    flexDirection: 'row',
    gap: primitives.spacing.xs,
  },
  month: {
    flex: 1,
    alignItems: 'center',
    gap: primitives.spacing.xs,
  },
  tick: {
    width: '100%',
    height: 8,
    ...m3Shape.extraSmall,
  },
  monthLabelWrap: {
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    ...m3Shape.full,
  },
  logisticsList: {
    gap: primitives.spacing.md,
  },
  logisticsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: primitives.spacing.md,
  },
  logisticsIcon: {
    width: 32,
    height: 32,
    ...m3Shape.medium,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  logisticsText: {
    flex: 1,
    gap: 2,
  },
  attribution: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: primitives.spacing.md,
    gap: primitives.spacing.xs,
  },
});

import React from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight } from 'lucide-react-native';
import { LinkChip, mapsUrl, openLink, urlHost } from '../../src/components/field/parts';
import { ApproachSketch } from '../../src/components/map/ApproachSketch';
import { GradeDistributionChart } from '../../src/components/routes/GradeDistributionChart';
import { PosterHeader, posterKeyForCrag } from '../../src/components/ui/PosterHeader';
import { StateView } from '../../src/components/ui/M3';
import { InstrumentButton, OfflinePill, PrimaryButton } from '../../src/components/ui/Primitives';
import { getCrag } from '../../src/data';
import type { Crag } from '../../src/data/schema';
import { formatGrade } from '../../src/lib/grades';
import { bestMonthsLabel, getSeasonStatus, monthLabel } from '../../src/lib/seasonality';
import { useAppState } from '../../src/state/AppState';
import { useTheme } from '../../src/theme/ThemeProvider';
import { m3Shape } from '../../src/theme/shape';
import { m3Typography, primitives, typography } from '../../src/theme/tokens';

let browseCount = 0;

function Season({ crag }: { crag: Crag }) {
  const { tokens } = useTheme();
  const current = new Date().getMonth() + 1;
  return (
    <View style={styles.block}>
      <Text accessibilityRole="header" style={[typography.sectionHeader, { color: tokens.text.primary }]}>Season</Text>
      <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
        Best months · {bestMonthsLabel(crag.bestMonths)}
      </Text>
      <View style={styles.months} accessible accessibilityLabel={'Best months ' + crag.bestMonths.map(monthLabel).join(', ')}>
        {Array.from({ length: 12 }, (_, i) => {
          const month = i + 1;
          const best = getSeasonStatus(crag, month) === 'prime';
          return (
            <View key={month} style={styles.month}>
              <View testID={'month-' + month} style={[styles.tick, { backgroundColor: best ? tokens.accent.primary : tokens.border.strong }]} />
              <Text style={[typography.specMono, { color: tokens.text.secondary }, month === current && styles.current]}>
                {monthLabel(month).slice(0, 1)}
              </Text>
            </View>
          );
        })}
      </View>
      <Text style={[typography.bodyEditorial, { color: tokens.text.primary }]}>{crag.seasonalityNotes}</Text>
    </View>
  );
}

export default function CragScreen() {
  const { cragId } = useLocalSearchParams<{ cragId: string }>();
  const crag = getCrag(cragId);
  const router = useRouter();
  const { scrollRate, tokens, colorScheme, gradeSystem, showToast } = useTheme();
  const { sent, ready, loadError } = useAppState();
  const insets = useSafeAreaInsets();
  const back = () => router.canGoBack() ? router.back() : router.replace('/');
  const body = [m3Typography.bodyMedium, { color: colorScheme.onSurface }];
  const muted = [typography.specMono, { color: colorScheme.onSurfaceVariant }];
  const heading = [m3Typography.titleLarge, { color: colorScheme.onSurface }];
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
  const directions = async () => {
    const query = coordinates.googleMapsQuery;
    if (Platform.OS === 'ios' && await openLink('https://maps.apple.com/?q=' + encodeURIComponent(query))) return;
    if (Platform.OS === 'android' && await openLink('geo:0,0?q=' + encodeURIComponent(query))) return;
    if (!(await openLink(mapsUrl(query)))) showToast({ message: 'Could not open maps. Search for ' + query });
  };
  const logistics = [
    ['From Cebu City', access.fromCebuCity],
    ['From the airport', access.fromAirport],
    ['Parking', access.parking],
    ['Approach', access.approachNotes || crag.approachSummary],
    ['Fees', access.accessFeeNotes],
  ] as const;
  const site = externalLinks.officialSiteUrl;
  return (
    <ScrollView decelerationRate={scrollRate} style={{ backgroundColor: tokens.bg.canvas }} contentContainerStyle={{ paddingBottom: insets.bottom + primitives.spacing.xxl }}>
      <PosterHeader
        imageKey={posterKeyForCrag(crag.id)}
        topLeft={<InstrumentButton label="Back" testID="crag-back" compact onDarkPoster onPress={back} />}
        topRight={<OfflinePill onDarkPoster />}
        kicker={crag.municipality + ' · ' + crag.region}
        title={crag.name}
        specs={[`${total} routes`, crag.aspect + ' face', formatGrade(gradeRangeFr.min, gradeSystem) + '–' + formatGrade(gradeRangeFr.max, gradeSystem)]}
      />
      <View style={styles.content}>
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
            <Text
              accessibilityRole="header"
              style={[m3Typography.titleSmall, { color: colorScheme.onErrorContainer }]}
            >
              Coordinate before visiting
            </Text>
            <Text style={[m3Typography.bodyMedium, { color: colorScheme.onErrorContainer }]}>
              {access.accessAdvisory || access.coordinationContact}
            </Text>
            <Text style={[m3Typography.bodyMedium, { color: colorScheme.onErrorContainer }]}>
              {crag.hardwareNotes}
            </Text>
            {site ? <LinkChip label={urlHost(site)} url={site} /> : null}
          </View>
        ) : null}
        <Text style={body}>{crag.summary}</Text>
        <View>
          <View style={styles.titleRow}>
            <Text accessibilityRole="header" style={heading}>Sectors</Text>
            <Text style={muted}>{sectors.length} TOTAL</Text>
          </View>
          {sectors.map((sector) => {
            const count = sector.routes.filter((route) => sent.has(route.id)).length;
            return (
              <Pressable
                key={sector.id}
                accessibilityRole="button"
                testID={'sector-' + sector.id}
                onPress={() => router.push({ pathname: '/crag/[cragId]/[sectorId]', params: { cragId: crag.id, sectorId: sector.id } })}
                style={({ pressed }) => [styles.row, { borderTopColor: tokens.border.hairline, backgroundColor: pressed ? tokens.bg.interactive : 'transparent' }]}
              >
                <View style={styles.name}>
                  <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>{sector.name}</Text>
                  {sector.subtitle ? <Text style={muted}>{sector.subtitle}</Text> : null}
                </View>
                <View style={styles.count}>
                  <Text style={muted}>{sector.routes.length} routes</Text>
                  {ready && !loadError && count > 0 ? <Text style={muted}>{count} sent</Text> : null}
                </View>
                <ChevronRight size={18} color={tokens.text.secondary} />
              </Pressable>
            );
          })}
          <InstrumentButton label={`Browse all ${total} routes`} testID="crag-routes"
            onPress={() => router.push({ pathname: '/routes', params: { cragId: crag.id, search: 'guide-' + ++browseCount } })} />
        </View>
        <View style={styles.block}>
          <Text accessibilityRole="header" style={heading}>Grade distribution</Text>
          <Text style={muted}>Select a grade to see its routes</Text>
          <GradeDistributionChart crag={crag} />
        </View>
        <Season crag={crag} />
        {!access.coordinationRequired ? (
          <View style={styles.block}>
            <Text accessibilityRole="header" style={heading}>Hardware</Text>
            <Text style={body}>{crag.hardwareNotes}</Text>
            {access.accessAdvisory ? <Text style={body}>{access.accessAdvisory}</Text> : null}
          </View>
        ) : null}
        <View style={styles.block}>
          <Text accessibilityRole="header" style={heading}>Getting there</Text>
          {logistics.map(([label, value]) => value ? (
            <View key={label} style={styles.name}>
              <Text style={muted}>{label}</Text>
              <Text style={body}>{value}</Text>
            </View>
          ) : null)}
          <ApproachSketch crag={crag} />
          {coordinates.precision === 'barangay-approx' ? <Text style={muted}>Approximate location · Barangay only</Text> : null}
          <PrimaryButton label="Directions" testID="crag-directions" onPress={() => void directions()} />
        </View>
        <View style={styles.block}>
          <Text style={muted}>Cebu Rock Climbing Community · 2026 Miniguidebook</Text>
          {crag.sources.includes('danao-routes-sheet') ? <Text style={muted}>Danao Climbing · Routes sheet</Text> : null}
          {site && !access.coordinationRequired ? <LinkChip label={urlHost(site)} url={site} /> : null}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  emptyScreen: { flex: 1, paddingHorizontal: primitives.spacing.lg },
  content: { paddingHorizontal: primitives.spacing.lg, paddingTop: primitives.spacing.xl, gap: primitives.spacing.xxl },
  block: { gap: primitives.spacing.md },
  advisory: { ...m3Shape.large, borderWidth: 1, padding: primitives.spacing.lg, gap: primitives.spacing.md },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginBottom: primitives.spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, gap: primitives.spacing.sm, minHeight: 60, paddingVertical: primitives.spacing.md },
  name: { flexShrink: 1, flexGrow: 1, gap: primitives.spacing.xs },
  count: { alignItems: 'flex-end' },
  months: { flexDirection: 'row', gap: primitives.spacing.xs },
  month: { flex: 1, alignItems: 'center', gap: primitives.spacing.xs },
  tick: { width: '100%', height: 8, ...m3Shape.extraSmall },
  current: { textDecorationLine: 'underline' },
});

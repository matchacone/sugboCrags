import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { ChevronDown } from 'lucide-react-native';
import type { RouteFilter } from '../../lib/filters';
import { gradeBand, GRADE_BANDS } from '../../lib/grades';
import { getCragName } from '../../lib/places';
import { convertFrench } from '../../lib/regional-routes';
import { TOUCH_TARGET_MIN } from '../../theme/layout';
import { m3Shape } from '../../theme/shape';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives, typography } from '../../theme/tokens';
import { InstrumentButton } from '../ui/Primitives';
import { SearchField } from '../ui/SearchField';
import { Chip } from './Chip';
import { CragFilterList } from './CragFilterList';
import { FilterModal } from './FilterModal';
import { EMPTY_FILTER, activeFilterCount, isFilterEmpty, toggleIn } from './filterState';
import { RouteFilterOptions } from './RouteFilterOptions';

export type FilterSheetKind = 'crag' | 'grade' | 'more';

/** "Kiokong (Quezon, Bukidnon)" is "Kiokong" on the control; its sheet has the full name. */
const shortName = (name: string) => name.replace(/ \(.*\)$/, '');

/** Search, one row of controls (Crag, Grade, Filters), then the match count and Reset. */
export function RouteFilterBar({
  filter,
  onChange,
  matchCount,
  totalCount,
  similar = false,
  initialSheet = null,
}: {
  filter: RouteFilter;
  onChange: (next: RouteFilter) => void;
  matchCount: number;
  totalCount: number;
  /** The results are similar names, not matches for what was typed. */
  similar?: boolean;
  /** Start with this sheet open. */
  initialSheet?: FilterSheetKind | null;
}) {
  const { tokens, gradeSystem } = useTheme();
  const [sheet, setSheet] = useState<FilterSheetKind | null>(initialSheet);
  const set = (patch: Partial<RouteFilter>) => onChange({ ...filter, ...patch });
  const close = () => setSheet(null);

  const crags = filter.cragIds ?? [];
  const bands = filter.bands ?? [];
  const exact = filter.gradeFr;
  const exactLabel = exact == null ? '' : exact && exact !== '-' ? (exact === 'Open' ? exact : convertFrench(exact, gradeSystem)) : 'Ungraded';
  const grades = bands.length + (exact == null ? 0 : 1);
  const more = activeFilterCount(filter) - crags.length - grades;

  const cragLabel =
    crags.length === 0 ? 'All crags' : crags.length === 1 ? shortName(getCragName(crags[0]) ?? '1 crag') : `${crags.length} crags`;
  const gradeLabel =
    grades === 0
      ? 'Grade'
      : grades > 1
        ? `${grades} grades`
        : exactLabel || (GRADE_BANDS.find((b) => b.band === bands[0])?.label ?? 'Ungraded');

  return (
    <View style={styles.wrap}>
      <SearchField
        testID="route-search"
        clearTestID="search-clear"
        label="Search routes"
        placeholder="Route, crag, wall or grade"
        value={filter.query ?? ''}
        onChangeText={(query) => set({ query: query || undefined })}
        style={styles.search}
      />

      <View style={styles.controls}>
        <Control
          testID="filter-crag"
          label={cragLabel}
          accessibilityLabel={`Crag: ${cragLabel}`}
          active={crags.length > 0}
          onPress={() => setSheet('crag')}
          grow
        />
        <Control
          testID="filter-grade"
          label={gradeLabel}
          accessibilityLabel={grades ? `Grade: ${gradeLabel}` : 'Grade: any'}
          active={grades > 0}
          onPress={() => setSheet('grade')}
        />
        <Control
          testID="filters-toggle"
          label={more ? `Filters · ${more}` : 'Filters'}
          accessibilityLabel={more ? `Filters, ${more} on` : 'Filters'}
          active={more > 0}
          onPress={() => setSheet('more')}
        />
      </View>

      <View style={styles.countRow}>
        <Text
          testID="match-count"
          style={[typography.bodyEditorial, { color: tokens.text.secondary }]}
          accessibilityLiveRegion="polite"
        >
          {similar
            ? `No exact match · ${matchCount} similar`
            : matchCount === totalCount
              ? `${totalCount} routes`
              : `${matchCount} of ${totalCount} routes`}
        </Text>
        {isFilterEmpty(filter) ? null : (
          <InstrumentButton label="Reset" onPress={() => onChange(EMPTY_FILTER)} compact testID="filters-reset" />
        )}
      </View>

      <FilterModal
        visible={sheet === 'crag'}
        title="Crag"
        matchCount={matchCount}
        onReset={crags.length ? () => set({ cragIds: undefined }) : undefined}
        onClose={close}
      >
        <CragFilterList selected={filter.cragIds} onChange={(cragIds) => set({ cragIds })} />
      </FilterModal>

      <FilterModal
        visible={sheet === 'grade'}
        title="Grade"
        matchCount={matchCount}
        onReset={grades ? () => set({ bands: undefined, gradeFr: undefined }) : undefined}
        onClose={close}
      >
        <View style={styles.chips}>
          {exact != null ? (
            <Chip
              testID="exact-grade"
              label={`${exactLabel} \u00d7`}
              keepCase
              accessibilityLabel={`Remove grade ${exactLabel}`}
              swatch={tokens.grade[gradeBand(exact)]}
              selected
              onPress={() => set({ gradeFr: undefined })}
            />
          ) : null}
          {GRADE_BANDS.map(({ band, label }) => (
            <Chip
              key={band}
              testID={`band-${band}`}
              label={label}
              keepCase
              accessibilityLabel={`Grade ${label}`}
              swatch={tokens.grade[band]}
              selected={bands.includes(band)}
              onPress={() => set({ bands: toggleIn(filter.bands, band) })}
            />
          ))}
        </View>
      </FilterModal>

      <RouteFilterOptions
        visible={sheet === 'more'}
        filter={filter}
        onChange={onChange}
        matchCount={matchCount}
        activeCount={more}
        onClose={close}
      />
    </View>
  );
}

function Control({
  label,
  accessibilityLabel,
  active,
  onPress,
  testID,
  grow = false,
}: {
  label: string;
  accessibilityLabel: string;
  active: boolean;
  onPress: () => void;
  testID: string;
  /** Takes the room the others leave: crag names are the longest. */
  grow?: boolean;
}) {
  const { colorScheme } = useTheme();
  const { fontScale } = useWindowDimensions();
  const fg = active ? colorScheme.onPrimaryContainer : colorScheme.onSurface;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.control,
        // Room for "All crags" at any text size; below it, the other controls move to the next line.
        grow && [styles.grow, { minWidth: 120 * fontScale }],
        {
          borderColor: active ? colorScheme.primary : colorScheme.outlineVariant,
          backgroundColor: active
            ? colorScheme.primaryContainer
            : pressed
              ? colorScheme.surfaceContainerHigh
              : colorScheme.surfaceContainerLow,
        },
      ]}
    >
      <Text style={[m3Typography.labelLarge, styles.controlText, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
      <ChevronDown size={16} strokeWidth={1.75} color={fg} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: primitives.spacing.sm, paddingTop: primitives.spacing.xs },
  search: { marginHorizontal: primitives.spacing.lg },
  // Wraps with large text or long labels, so none is cut short.
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: primitives.spacing.sm, paddingHorizontal: primitives.spacing.lg },
  control: {
    minHeight: TOUCH_TARGET_MIN,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.xs,
    paddingHorizontal: primitives.spacing.md,
    borderWidth: 1,
    ...m3Shape.small,
  },
  grow: { flexGrow: 1, flexShrink: 1 },
  controlText: { flexShrink: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: primitives.spacing.sm, rowGap: primitives.spacing.md },
  countRow: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: primitives.spacing.lg,
  },
});

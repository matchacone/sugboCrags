import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { CRAGS } from '../../data';
import type { RouteFilter } from '../../lib/filters';
import { formatGrade, gradeBand, GRADE_BANDS } from '../../lib/grades';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { InstrumentButton } from '../ui/Primitives';
import { SearchField } from '../ui/SearchField';
import { Chip } from './Chip';
import { RouteFilterSheet } from './RouteFilterSheet';
import { EMPTY_FILTER, activeFilterCount, isFilterEmpty, toggleIn } from './filterState';

/**
 * Sits in the glass bar pinned over the route list: search, grade bands, match count and Reset.
 * The rest of the filters open in RouteFilterSheet.
 */
export function RouteFilterBar({
  filter,
  onChange,
  matchCount,
  totalCount,
  similar = false,
  initiallyExpanded = false,
}: {
  filter: RouteFilter;
  onChange: (next: RouteFilter) => void;
  matchCount: number;
  totalCount: number;
  /** The results are similar names, not matches for what was typed. */
  similar?: boolean;
  /** Start with the filter sheet open. */
  initiallyExpanded?: boolean;
}) {
  const { tokens, gradeSystem } = useTheme();
  const [sheetOpen, setSheetOpen] = useState(initiallyExpanded);
  const set = (patch: Partial<RouteFilter>) => onChange({ ...filter, ...patch });
  const exactGrade = filter.gradeFr;
  const gradeLabel = exactGrade == null ? '' : formatGrade(exactGrade, gradeSystem) || 'Ungraded';
  const inSheet = activeFilterCount(filter) - (filter.bands?.length ?? 0) - (exactGrade == null ? 0 : 1);

  return (
    <View style={styles.wrap}>
      <SearchField
        testID="route-search"
        clearTestID="search-clear"
        label="Search routes"
        placeholder="Route, grade, crag or first ascent"
        value={filter.query ?? ''}
        onChangeText={(query) => set({ query: query || undefined })}
        style={styles.search}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.chipRow}
      >
        <Chip
          keepCase
          testID="filters-toggle"
          label={inSheet ? `Filters · ${inSheet}` : 'Filters'}
          accessibilityLabel={inSheet ? `Filters, ${inSheet} on` : 'Filters'}
          selected={inSheet > 0}
          onPress={() => setSheetOpen(true)}
        />
        {CRAGS.filter((crag) => filter.cragIds?.includes(crag.id)).map((crag) => (
          <Chip
            key={crag.id}
            testID={`remove-crag-${crag.id}`}
            label={`${crag.name} ×`}
            keepCase
            accessibilityLabel={`Remove ${crag.name} filter`}
            selected
            onPress={() => set({ cragIds: toggleIn(filter.cragIds, crag.id) })}
          />
        ))}
        {exactGrade != null && (
          <Chip
            testID="exact-grade"
            label={`${gradeLabel} \u00d7`}
            keepCase
            accessibilityLabel={`Remove grade ${gradeLabel}`}
            swatch={tokens.grade[gradeBand(exactGrade)]}
            selected
            onPress={() => set({ gradeFr: undefined })}
          />
        )}
        {GRADE_BANDS.map(({ band, label }) => (
          <Chip
            key={band}
            testID={`band-${band}`}
            label={label}
            keepCase
            accessibilityLabel={`Grade ${label}`}
            swatch={tokens.grade[band]}
            selected={filter.bands?.includes(band) ?? false}
            onPress={() => set({ bands: toggleIn(filter.bands, band) })}
          />
        ))}
      </ScrollView>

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
              : `${matchCount} of ${totalCount}`}
        </Text>
        {isFilterEmpty(filter) ? null : (
          <InstrumentButton label="Reset" onPress={() => onChange(EMPTY_FILTER)} compact testID="filters-reset" />
        )}
      </View>

      <RouteFilterSheet
        visible={sheetOpen}
        filter={filter}
        onChange={onChange}
        matchCount={matchCount}
        activeCount={inSheet}
        onClose={() => setSheetOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: primitives.spacing.xs, paddingTop: primitives.spacing.md },
  search: { marginHorizontal: primitives.spacing.lg },
  chipRow: { gap: primitives.spacing.sm, paddingHorizontal: primitives.spacing.lg, paddingVertical: 4 },
  countRow: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: primitives.spacing.lg,
  },
});

import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Search, X } from 'lucide-react-native';
import type { RouteFilter } from '../../lib/filters';
import { GRADE_BANDS } from '../../lib/grades';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts, primitives, typography } from '../../theme/tokens';
import { concentric, radius, shape } from '../../theme/shape';
import { InstrumentButton } from '../ui/Primitives';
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
  initiallyExpanded = false,
}: {
  filter: RouteFilter;
  onChange: (next: RouteFilter) => void;
  matchCount: number;
  totalCount: number;
  /** Start with the filter sheet open. */
  initiallyExpanded?: boolean;
}) {
  const { tokens } = useTheme();
  const [sheetOpen, setSheetOpen] = useState(initiallyExpanded);
  const set = (patch: Partial<RouteFilter>) => onChange({ ...filter, ...patch });
  // Filters that live in the sheet (everything except grade bands).
  const inSheet = activeFilterCount(filter) - (filter.bands?.length ?? 0);

  return (
    <View style={styles.wrap}>
      <View style={[styles.search, { borderColor: tokens.border.strong, backgroundColor: tokens.bg.surface }]}>
        <Search size={16} strokeWidth={1.5} color={tokens.text.secondary} />
        <TextInput
          testID="route-search"
          value={filter.query ?? ''}
          onChangeText={(query) => set({ query: query || undefined })}
          placeholder="Route, sector, first ascent"
          placeholderTextColor={tokens.text.secondary}
          underlineColorAndroid="transparent"
          cursorColor={tokens.accent.primary}
          selectionColor={tokens.accent.primary}
          accessibilityLabel="Search routes"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          style={[styles.input, { color: tokens.text.primary }]}
        />
        {filter.query ? (
          <Pressable
            testID="search-clear"
            onPress={() => set({ query: undefined })}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            style={({ pressed }) => [styles.clear, pressed && { backgroundColor: tokens.bg.surfaceRaised }]}
          >
            <X size={18} strokeWidth={1.5} color={tokens.text.secondary} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.chipRow}
      >
        <Chip
          testID="filters-toggle"
          label={inSheet ? `Filters · ${inSheet}` : 'Filters'}
          accessibilityLabel={inSheet ? `Filters, ${inSheet} on` : 'Filters'}
          selected={inSheet > 0}
          onPress={() => setSheetOpen(true)}
        />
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
          style={[typography.specMono, { color: tokens.text.secondary }]}
          accessibilityLiveRegion="polite"
        >
          {matchCount === totalCount ? `${totalCount} ROUTES` : `${matchCount} OF ${totalCount}`}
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
  wrap: { gap: primitives.spacing.sm, paddingTop: primitives.spacing.md },
  search: {
    height: 48,
    marginHorizontal: primitives.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    borderWidth: 1,
    ...shape.control,
    paddingLeft: primitives.spacing.md,
  },
  input: { flex: 1, height: 48, fontFamily: fonts.regular, fontSize: 15, padding: 0 },
  // Inside the 1px border of the search field.
  clear: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', ...concentric(radius.control, 1) },
  chipRow: { gap: primitives.spacing.sm, paddingHorizontal: primitives.spacing.lg, paddingVertical: 4 },
  countRow: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: primitives.spacing.lg,
  },
});

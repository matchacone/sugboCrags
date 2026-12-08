import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { CRAGS } from '../../data';
import type { RouteFilter } from '../../lib/filters';
import { GRADE_BANDS } from '../../lib/grades';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts, primitives, typography } from '../../theme/tokens';
import { InstrumentButton } from '../ui/Primitives';
import { Chip } from './Chip';
import { EMPTY_FILTER, activeFilterCount, isFilterEmpty, toggleIn } from './filterState';

const DRAW_OPTIONS = [8, 10, 12, 14];
const STAR_OPTIONS = [3, 4, 5];
const TICK_OPTIONS: { value: NonNullable<RouteFilter['tickStatus']>; label: string }[] = [
  { value: 'sent', label: 'Sent' },
  { value: 'unsent', label: 'Not sent' },
  { value: 'project', label: 'Project' },
];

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
  initiallyExpanded?: boolean;
}) {
  const { tokens } = useTheme();
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const set = (patch: Partial<RouteFilter>) => onChange({ ...filter, ...patch });
  const active = activeFilterCount(filter);
  // Filters hidden in the collapsed panel (everything except grade bands).
  const hiddenActive = active - (filter.bands?.length ?? 0);

  return (
    <View style={styles.wrap}>
      <View style={[styles.search, { borderColor: tokens.border.strong, backgroundColor: tokens.bg.surface }]}>
        <Search size={16} strokeWidth={1.5} color={tokens.text.secondary} />
        <TextInput
          testID="route-search"
          value={filter.query ?? ''}
          onChangeText={(query) => set({ query: query || undefined })}
          placeholder="Route, sector, first ascent"
          placeholderTextColor={tokens.text.muted}
          accessibilityLabel="Search routes"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          style={[styles.input, { color: tokens.text.primary }]}
        />
        {filter.query ? (
          <Pressable
            onPress={() => set({ query: undefined })}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            hitSlop={12}
            style={styles.clear}
          >
            <X size={16} strokeWidth={1.5} color={tokens.text.secondary} />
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
          label={hiddenActive ? `Filters · ${hiddenActive}` : 'Filters'}
          accessibilityLabel={expanded ? 'Hide filters' : 'Show filters'}
          selected={expanded}
          onPress={() => setExpanded((v) => !v)}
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

      {expanded ? (
        <View style={styles.panel}>
          <Group label="Crag">
            {CRAGS.map((c) => (
              <Chip
                key={c.id}
                testID={`crag-${c.id}`}
                label={c.name}
                selected={filter.cragIds?.includes(c.id) ?? false}
                onPress={() => set({ cragIds: toggleIn(filter.cragIds, c.id) })}
              />
            ))}
          </Group>
          <Group label="Max draws">
            {DRAW_OPTIONS.map((n) => (
              <Chip
                key={n}
                testID={`draws-${n}`}
                label={String(n)}
                accessibilityLabel={`Up to ${n} draws`}
                selected={filter.maxDraws === n}
                onPress={() => set({ maxDraws: filter.maxDraws === n ? undefined : n })}
              />
            ))}
          </Group>
          <Group label="Min stars">
            {STAR_OPTIONS.map((n) => (
              <Chip
                key={n}
                testID={`stars-${n}`}
                label={n === 5 ? '5' : `${n}+`}
                accessibilityLabel={`${n} stars or more`}
                selected={filter.minStars === n}
                onPress={() => set({ minStars: filter.minStars === n ? undefined : n })}
              />
            ))}
          </Group>
          <Group label="Type">
            <Chip
              testID="toggle-multi"
              label="Multi-pitch"
              selected={!!filter.multiPitchOnly}
              onPress={() => set({ multiPitchOnly: filter.multiPitchOnly ? undefined : true })}
            />
            <Chip
              testID="toggle-open"
              label="Open projects"
              selected={!!filter.openProjectsOnly}
              onPress={() => set({ openProjectsOnly: filter.openProjectsOnly ? undefined : true })}
            />
            <Chip
              testID="toggle-rope"
              label="Rope warning"
              selected={!!filter.ropeWarningOnly}
              onPress={() => set({ ropeWarningOnly: filter.ropeWarningOnly ? undefined : true })}
            />
          </Group>
          <Group label="Ticks">
            {TICK_OPTIONS.map((o) => (
              <Chip
                key={o.value}
                testID={`tick-${o.value}`}
                label={o.label}
                selected={filter.tickStatus === o.value}
                onPress={() => set({ tickStatus: filter.tickStatus === o.value ? undefined : o.value })}
              />
            ))}
          </Group>
        </View>
      ) : null}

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
    </View>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  const { tokens } = useTheme();
  return (
    <View style={styles.group}>
      <Text style={[typography.microLabel, { color: tokens.text.muted }]}>{label}</Text>
      <View style={styles.groupChips}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: primitives.spacing.md, paddingTop: primitives.spacing.md },
  search: {
    height: 48,
    marginHorizontal: primitives.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    borderWidth: 1,
    borderRadius: primitives.radius.instrument,
    paddingHorizontal: primitives.spacing.md,
  },
  input: { flex: 1, height: 48, fontFamily: fonts.regular, fontSize: 15, padding: 0 },
  clear: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  chipRow: { gap: primitives.spacing.sm, paddingHorizontal: primitives.spacing.lg, paddingVertical: 4 },
  panel: { gap: primitives.spacing.lg, paddingHorizontal: primitives.spacing.lg },
  group: { gap: primitives.spacing.sm },
  groupChips: { flexDirection: 'row', flexWrap: 'wrap', gap: primitives.spacing.sm, rowGap: primitives.spacing.md },
  countRow: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: primitives.spacing.lg,
  },
});

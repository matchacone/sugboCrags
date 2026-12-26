import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { RouteFilter } from '../../lib/filters';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives, typography } from '../../theme/tokens';
import { Chip } from './Chip';
import { FilterModal } from './FilterModal';

const DRAW_OPTIONS = [8, 10, 12, 14];
const STAR_OPTIONS = [3, 4, 5];
const TICK_OPTIONS: { value: NonNullable<RouteFilter['tickStatus']>; label: string }[] = [
  { value: 'sent', label: 'Sent' },
  { value: 'unsent', label: 'Not sent' },
  { value: 'project', label: 'Project' },
];

/**
 * Protection, route type and tick filters in a bottom sheet over the list.
 * Chips apply at once, so the list behind and the button count stay live.
 */
export function RouteFilterOptions({
  visible,
  filter,
  onChange,
  matchCount,
  activeCount,
  onClose,
}: {
  visible: boolean;
  filter: RouteFilter;
  onChange: (next: RouteFilter) => void;
  matchCount: number;
  /** Filters set in this sheet. */
  activeCount: number;
  onClose: () => void;
}) {
  const { colorScheme } = useTheme();
  const set = (patch: Partial<RouteFilter>) => onChange({ ...filter, ...patch });

  // Clears only what this sheet controls.
  const reset = () => {
    const next: RouteFilter = {};
    if (filter.query) next.query = filter.query;
    if (filter.cragIds) next.cragIds = filter.cragIds;
    if (filter.bands) next.bands = filter.bands;
    if (filter.gradeFr != null) next.gradeFr = filter.gradeFr;
    onChange(next);
  };

  return (
    <FilterModal
      visible={visible}
      title={activeCount ? `Filters · ${activeCount}` : 'Filters'}
      matchCount={matchCount}
      onReset={activeCount ? reset : undefined}
      onClose={onClose}
    >
      {/* Two short groups share a row so the sheet stays low and the list shows above it. */}
      <View style={styles.pair}>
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
      </View>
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
      <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>
        Stars, rope warnings and ticks leave out routes listed from theCrag.
      </Text>
    </FilterModal>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  const { tokens } = useTheme();
  return (
    <View style={styles.group}>
      <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>{label}</Text>
      <View style={styles.groupChips}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: primitives.spacing.sm },
  pair: { flexDirection: 'row', flexWrap: 'wrap', columnGap: primitives.spacing.xl, rowGap: primitives.spacing.lg },
  groupChips: { flexDirection: 'row', flexWrap: 'wrap', gap: primitives.spacing.sm, rowGap: primitives.spacing.md },
});

import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CRAGS } from '../../data';
import type { RouteFilter } from '../../lib/filters';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { InstrumentButton, PrimaryButton } from '../ui/Primitives';
import { SheetHeader } from '../ui/SheetHeader';
import { GlassSurface } from '../ui/Glass';
import { shape } from '../../theme/shape';
import { Chip } from './Chip';
import { toggleIn } from './filterState';

const DRAW_OPTIONS = [8, 10, 12, 14];
const STAR_OPTIONS = [3, 4, 5];
const TICK_OPTIONS: { value: NonNullable<RouteFilter['tickStatus']>; label: string }[] = [
  { value: 'sent', label: 'Sent' },
  { value: 'unsent', label: 'Not sent' },
  { value: 'project', label: 'Project' },
];

/**
 * Crag, protection, route type and tick filters in a bottom sheet over the list.
 * Chips apply at once, so the list behind and the button count stay live.
 */
export function RouteFilterSheet({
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
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const set = (patch: Partial<RouteFilter>) => onChange({ ...filter, ...patch });

  // Clears only what this sheet controls.
  const reset = () => {
    const next: RouteFilter = {};
    if (filter.query) next.query = filter.query;
    if (filter.bands) next.bands = filter.bands;
    if (filter.gradeFr != null) next.gradeFr = filter.gradeFr;
    onChange(next);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={styles.root}>
        <Pressable
          testID="filters-scrim"
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close filters"
          style={[styles.scrim, { backgroundColor: tokens.bg.scrimTop }]}
        />
        {/* The whole sheet is one sheet of glass over the list, so its header stays plain. */}
        <GlassSurface testID="filters-sheet" edge="top" thick style={styles.sheet}>
          <SheetHeader
            showHandle
            glass={false}
            label={activeCount ? `Filters · ${activeCount}` : 'Filters'}
            onClose={onClose}
            closeLabel="Close filters"
            action={activeCount ? <InstrumentButton label="Reset" onPress={reset} compact testID="sheet-reset" /> : null}
          />
          <ScrollView contentContainerStyle={styles.panel}>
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
          </ScrollView>
          <View
            style={[
              styles.footer,
              { borderTopColor: tokens.border.hairline, paddingBottom: Math.max(insets.bottom, primitives.spacing.md) },
            ]}
          >
            <PrimaryButton
              testID="filters-show"
              label={matchCount === 1 ? 'Show 1 route' : `Show ${matchCount} routes`}
              onPress={onClose}
            />
          </View>
        </GlassSurface>
      </View>
    </Modal>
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
  root: { flex: 1, justifyContent: 'flex-end' },
  // Runs behind the sheet too, so the glass and its rounded corners sit on the dimmed list.
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  sheet: { maxHeight: '62%', ...shape.sheetTop },
  panel: {
    gap: primitives.spacing.lg,
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.xs,
    paddingBottom: primitives.spacing.lg,
  },
  group: { gap: primitives.spacing.sm },
  pair: { flexDirection: 'row', flexWrap: 'wrap', columnGap: primitives.spacing.xl, rowGap: primitives.spacing.lg },
  groupChips: { flexDirection: 'row', flexWrap: 'wrap', gap: primitives.spacing.sm, rowGap: primitives.spacing.md },
  footer: { paddingHorizontal: primitives.spacing.lg, paddingTop: primitives.spacing.md, borderTopWidth: 1 },
});

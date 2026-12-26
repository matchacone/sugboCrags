import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { cragsByIslandGroup } from '../../data';
import { LISTED_CRAGS, LISTED_ROUTE_COUNTS } from '../../lib/route-list';
import { TOUCH_TARGET_MIN } from '../../theme/layout';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives } from '../../theme/tokens';
import { toggleIn } from './filterState';

const GROUPS = cragsByIslandGroup(LISTED_CRAGS).filter((g) => g.crags.length);

/** Every crag with routes, by island group and then by name. Several can be chosen. */
export function CragFilterList({
  selected,
  onChange,
}: {
  selected: string[] | undefined;
  onChange: (cragIds: string[] | undefined) => void;
}) {
  const { colorScheme } = useTheme();
  return (
    <View style={styles.groups}>
      {GROUPS.map((group) => (
        <View key={group.islandGroup}>
          <Text
            accessibilityRole="header"
            style={[m3Typography.labelLarge, { color: colorScheme.onSurfaceVariant }]}
          >
            {group.islandGroup}
          </Text>
          {group.crags.map((crag) => {
            const on = selected?.includes(crag.id) ?? false;
            const count = LISTED_ROUTE_COUNTS.get(crag.id) ?? 0;
            return (
              <Pressable
                key={crag.id}
                testID={`crag-${crag.id}`}
                accessibilityRole="button"
                accessibilityLabel={`${crag.name}, ${crag.province}, ${count} routes`}
                accessibilityState={{ selected: on }}
                onPress={() => onChange(toggleIn(selected, crag.id))}
                style={({ pressed }) => [
                  styles.row,
                  { borderBottomColor: colorScheme.outlineVariant },
                  pressed && { backgroundColor: colorScheme.surfaceContainerHigh },
                ]}
              >
                <View style={styles.body}>
                  <Text style={[m3Typography.titleMedium, { color: colorScheme.onSurface }]}>{crag.name}</Text>
                  <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>
                    {crag.province} · {count} routes
                  </Text>
                </View>
                {on ? <Check size={20} strokeWidth={2} color={colorScheme.primary} /> : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  groups: { gap: primitives.spacing.lg },
  row: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.md,
    paddingVertical: primitives.spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  body: { flex: 1, gap: 2 },
});

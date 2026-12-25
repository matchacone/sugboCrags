import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { GYMS, PHILIPPINES } from '../../data';
import { islandGroupOf } from '../../data/regions';
import type { Gym, IslandGroup, PhRegion } from '../../data/schema';
import { createSearch } from '../../lib/search';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { Input } from '../logbook/formParts';
import { InstrumentButton } from '../ui/Primitives';
import { SearchField } from '../ui/SearchField';
import { SHEET_HEADER_HEIGHT } from '../ui/SheetHeader';

export interface GymChoice {
  gymId?: string;
  gymName: string;
  city?: string;
  region?: PhRegion;
}

interface CatalogGym {
  id: string;
  name: string;
  city: string;
  region: PhRegion;
  islandGroup: IslandGroup;
  status: Gym['status'];
}

const STATUS_LABEL: Partial<Record<Gym['status'], string>> = {
  'coming-soon': 'COMING SOON',
  unverified: 'UNVERIFIED',
  closed: 'CLOSED',
};

const ALL_GYMS: CatalogGym[] = (() => {
  const seen = new Set<string>();
  const list: CatalogGym[] = [];
  const push = (g: Gym, region: PhRegion) => {
    if (seen.has(g.id)) return;
    seen.add(g.id);
    list.push({
      id: g.id,
      name: g.name,
      city: g.city,
      region,
      islandGroup: islandGroupOf(region),
      status: g.status,
    });
  };
  for (const g of GYMS.gyms) push(g, 'Central Visayas');
  for (const g of PHILIPPINES.gyms) push(g, g.region);
  return list.sort((a, b) => a.name.localeCompare(b.name));
})();

const searchCatalogGyms = createSearch(ALL_GYMS, (g) => ({
  names: [g.name],
  places: [g.city, g.region, g.islandGroup],
}));

export function GymPicker({
  selectedId,
  selectedName,
  onSelect,
  keyboardHeight,
  allowCustom = true,
}: {
  selectedId?: string;
  selectedName?: string;
  onSelect: (choice: GymChoice) => void;
  keyboardHeight: number;
  allowCustom?: boolean;
}) {
  const { scrollRate, tokens } = useTheme();
  const [query, setQuery] = useState('');
  const [customName, setCustomName] = useState(selectedId ? '' : (selectedName ?? ''));
  const { items, similar } = useMemo(() => searchCatalogGyms(query), [query]);

  const groups = useMemo(() => {
    const order: IslandGroup[] = ['Luzon', 'Visayas', 'Mindanao'];
    return order
      .map((islandGroup) => ({
        islandGroup,
        gyms: items.filter((g) => g.islandGroup === islandGroup),
      }))
      .filter((g) => g.gyms.length > 0);
  }, [items]);

  const useCustom = () => {
    const trimmed = (customName || query).trim();
    if (!trimmed) return;
    onSelect({ gymName: trimmed });
  };

  return (
    <ScrollView
      decelerationRate={scrollRate}
      nestedScrollEnabled
      keyboardShouldPersistTaps="handled"
      scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
      contentContainerStyle={[styles.content, { paddingBottom: primitives.spacing.xxl + keyboardHeight }]}
    >
      <View style={styles.pad}>
        <SearchField
          testID="gym-search"
          label="Search gyms"
          placeholder="Gym name, city or region"
          value={query}
          onChangeText={setQuery}
        />
        {similar ? (
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>No exact match. Similar names:</Text>
        ) : null}

        {allowCustom ? (
          <View style={[styles.customBox, { borderColor: tokens.border.hairline, backgroundColor: tokens.bg.surfaceRaised }]}>
            <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>Or enter an unlisted gym</Text>
            <View style={styles.customRow}>
              <View style={styles.customInput}>
                <Input
                  testID="custom-gym-input"
                  label="Custom gym name"
                  value={customName}
                  onChangeText={setCustomName}
                  placeholder="e.g. Local Bouldering Co."
                />
              </View>
              <InstrumentButton
                testID="use-custom-gym"
                label="Use"
                onPress={useCustom}
              />
            </View>
          </View>
        ) : null}
      </View>

      {groups.map((group) => (
        <View key={group.islandGroup}>
          <Text accessibilityRole="header" style={[typography.microLabel, styles.group, { color: tokens.text.secondary }]}>
            {group.islandGroup}
          </Text>
          {group.gyms.map((g) => {
            const selected = g.id === selectedId;
            const detail = [g.city.toUpperCase(), g.region.toUpperCase(), STATUS_LABEL[g.status]].filter(Boolean).join(' · ');
            return (
              <Pressable
                key={g.id}
                testID={`pick-gym-${g.id}`}
                onPress={() => onSelect({ gymId: g.id, gymName: g.name, city: g.city, region: g.region })}
                accessibilityRole="button"
                accessibilityLabel={`${g.name}, ${detail}`}
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.row,
                  { borderBottomColor: tokens.border.hairline },
                  (selected || pressed) && { backgroundColor: tokens.bg.surfaceRaised },
                ]}
              >
                <View style={styles.body}>
                  <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>{g.name}</Text>
                  <Text style={[typography.specMono, { color: tokens.text.secondary }]}>{detail}</Text>
                </View>
                {selected ? <Check size={18} strokeWidth={2} color={tokens.text.primary} /> : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.xs,
  },
  pad: {
    paddingHorizontal: primitives.spacing.md,
    gap: primitives.spacing.sm,
  },
  customBox: {
    borderWidth: 1,
    borderRadius: 6,
    padding: primitives.spacing.sm,
    gap: primitives.spacing.xs,
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.xs,
  },
  customInput: {
    flex: 1,
  },
  group: {
    paddingHorizontal: primitives.spacing.md,
    paddingTop: primitives.spacing.md,
    paddingBottom: primitives.spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: primitives.spacing.md,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: primitives.spacing.sm,
  },
  body: {
    flex: 1,
    gap: 2,
  },
});

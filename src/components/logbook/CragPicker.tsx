import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { CRAG_DIRECTORY, cragsByIslandGroup, type DirectoryCrag } from '../../data';
import { searchCrags } from '../../lib/places';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { SearchField } from '../ui/SearchField';
import { SHEET_HEADER_HEIGHT } from '../ui/SheetHeader';

const STATUS_LABEL: Partial<Record<DirectoryCrag['status'], string>> = { closed: 'CLOSED', unknown: 'UNVERIFIED' };

/**
 * The crag step of the entry sheet. `saved` is what an existing entry was stored with, offered
 * again when that crag is no longer in the directory.
 */
export function CragPicker({
  selectedId,
  saved,
  onSelect,
  keyboardHeight,
  emptyMessage = 'No crag matches. Only listed crags can be logged.',
}: {
  selectedId: string;
  saved?: { cragId: string; cragName: string; region: string };
  onSelect: (cragId: string) => void;
  /** Added below the list so the last results can be scrolled above the keyboard. */
  keyboardHeight: number;
  emptyMessage?: string;
}) {
  const { tokens } = useTheme();
  const [query, setQuery] = useState('');
  const { items, similar } = searchCrags(query);
  const groups = cragsByIslandGroup(items).filter((g) => g.crags.length);
  const gone = saved && !CRAG_DIRECTORY.some((c) => c.id === saved.cragId) ? saved : undefined;

  const row = (id: string, name: string, detail: string) => {
    const selected = id === selectedId;
    return (
      <Pressable
        key={id}
        testID={`pick-${id}`}
        onPress={() => onSelect(id)}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${detail}`}
        accessibilityState={{ selected }}
        style={({ pressed }) => [
          styles.row,
          { borderBottomColor: tokens.border.hairline },
          (selected || pressed) && { backgroundColor: tokens.bg.surfaceRaised },
        ]}
      >
        <View style={styles.body}>
          <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>{name}</Text>
          <Text style={[typography.specMono, { color: tokens.text.secondary }]}>{detail}</Text>
        </View>
        {selected ? <Check size={18} strokeWidth={2} color={tokens.text.primary} /> : null}
      </Pressable>
    );
  };

  return (
    <ScrollView
      nestedScrollEnabled
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingBottom: primitives.spacing.xxl + keyboardHeight }]}
    >
      <View style={styles.pad}>
        <SearchField testID="crag-search" label="Search crags" placeholder="Crag, town or province" value={query} onChangeText={setQuery} />
        {similar ? (
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>No exact match. Similar names:</Text>
        ) : null}
        {gone ? (
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
            This entry is saved under {gone.cragName}, which is no longer in the crag list. You can keep it, or replace
            it with a listed crag.
          </Text>
        ) : null}
      </View>

      {gone ? row(gone.cragId, gone.cragName, `${gone.region.toUpperCase()} · NOT IN THE LIST`) : null}

      {groups.map((group) => (
        <View key={group.islandGroup}>
          <Text accessibilityRole="header" style={[typography.microLabel, styles.group, { color: tokens.text.secondary }]}>
            {group.islandGroup}
          </Text>
          {group.crags.map((c) =>
            row(c.id, c.name, [c.province.toUpperCase(), STATUS_LABEL[c.status]].filter(Boolean).join(' · ')),
          )}
        </View>
      ))}

      {groups.length ? null : (
        <Text style={[typography.bodyEditorial, styles.pad, { color: tokens.text.secondary }]}>
          {emptyMessage}
        </Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.sm },
  pad: { paddingHorizontal: primitives.spacing.lg, gap: primitives.spacing.md },
  group: { paddingHorizontal: primitives.spacing.lg, paddingTop: primitives.spacing.lg, paddingBottom: primitives.spacing.sm },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.md,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.sm,
    borderBottomWidth: 1,
  },
  body: { flex: 1, gap: 2 },
});

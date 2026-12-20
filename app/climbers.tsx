import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { InstrumentButton } from '../src/components/ui/Primitives';
import { SearchField } from '../src/components/ui/SearchField';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../src/components/ui/SheetHeader';
import type { ClimberProfile } from '../src/lib/social-types';
import { useSocial } from '../src/state/SocialState';
import { useTheme } from '../src/theme/ThemeProvider';
import { primitives, typography } from '../src/theme/tokens';

export default function ClimbersDirectoryScreen() {
  const { scrollRate, tokens } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { searchClimbers, toggleFollow } = useSocial();
  const [query, setQuery] = useState('');

  const results = useMemo(() => searchClimbers(query), [searchClimbers, query]);

  const renderItem = ({ item }: { item: ClimberProfile }) => (
    <Pressable
      testID={`climber-row-${item.handle}`}
      onPress={() => router.push({ pathname: '/climber/[handle]', params: { handle: item.handle } })}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: tokens.border.hairline },
        pressed && { backgroundColor: tokens.bg.surfaceRaised },
      ]}
    >
      <View style={styles.info}>
        <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>{item.displayName}</Text>
        <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
          @{item.handle}
          {item.homeRegion ? ` · ${item.homeRegion}` : ''}
        </Text>
      </View>
      <InstrumentButton
        testID={`follow-btn-${item.handle}`}
        label={item.isFollowedByViewer ? 'Following' : 'Follow'}
        active={item.isFollowedByViewer}
        compact
        onPress={() => toggleFollow(item.id)}
      />
    </Pressable>
  );

  return (
    <View style={[styles.screen, { backgroundColor: tokens.bg.canvas }]}>
      <SheetHeader label="Climbers" onClose={() => router.dismiss()} />
      <View style={styles.searchWrap}>
        <SearchField
          testID="climbers-search"
          label="Search climbers"
          placeholder="Name, @handle, or region"
          value={query}
          onChangeText={setQuery}
        />
      </View>
      <FlatList
        decelerationRate={scrollRate}
        data={results}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
              {`No climbers match "${query}".`}
            </Text>
          </View>
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + primitives.spacing.xl }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  searchWrap: {
    paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.md,
    paddingBottom: primitives.spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.md,
    paddingVertical: primitives.spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  empty: {
    padding: primitives.spacing.lg,
  },
});

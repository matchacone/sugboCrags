import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Users } from 'lucide-react-native';
import { StateView } from '../src/components/ui/M3';
import { InstrumentButton } from '../src/components/ui/Primitives';
import { SearchField } from '../src/components/ui/SearchField';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../src/components/ui/SheetHeader';
import type { ClimberProfile } from '../src/lib/social-types';
import { useSocial } from '../src/state/SocialState';
import { useTheme } from '../src/theme/ThemeProvider';
import { m3Typography, primitives } from '../src/theme/tokens';

export default function ClimbersDirectoryScreen() {
  const { scrollRate, colorScheme } = useTheme();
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
      accessibilityLabel={`${item.displayName}, @${item.handle}`}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colorScheme.outlineVariant },
        pressed && { backgroundColor: colorScheme.surfaceContainerHigh },
      ]}
    >
      <View style={styles.info}>
        <Text style={[m3Typography.titleMedium, { color: colorScheme.onSurface }]}>
          {item.displayName}
        </Text>
        <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}>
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
    <View style={[styles.screen, { backgroundColor: colorScheme.surfaceContainerLow }]}>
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
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={styles.empty}>
            <StateView
              variant="empty"
              icon={<Users size={22} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />}
              title="No matching climbers"
              description={`No climbers match "${query}".`}
            />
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
    paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.md,
    paddingHorizontal: primitives.spacing.lg,
    paddingBottom: primitives.spacing.sm,
  },
  row: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.md,
    paddingHorizontal: primitives.spacing.lg,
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

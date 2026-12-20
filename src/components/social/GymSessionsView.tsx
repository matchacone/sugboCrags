import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatDuration, GYM_DISCIPLINE_LABEL, GYM_FOCUS_LABEL, GYM_FOCUS_OPTIONS } from '../../lib/gym-sessions-db';
import type { GymSession, GymSessionFocus } from '../../lib/social-types';
import { useAppState } from '../../state/AppState';
import { tabBarSpace } from '../../theme/layout';
import { shape } from '../../theme/shape';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { Chip } from '../routes/Chip';
import { formatDate } from '../ticks/dates';
import { PrimaryButton } from '../ui/Primitives';

type FocusFilter = 'all' | GymSessionFocus;

export function GymSessionsView({
  header,
}: {
  header: React.ReactElement;
}) {
  const { scrollRate, tokens } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { gymSessions } = useAppState();
  const [focusFilter, setFocusFilter] = useState<FocusFilter>('all');

  const filtered = useMemo(
    () => (focusFilter === 'all' ? gymSessions : gymSessions.filter((s) => s.focus === focusFilter)),
    [gymSessions, focusFilter],
  );

  const listHeader = (
    <View>
      {header}
      {gymSessions.length > 0 ? (
        <View style={styles.controls}>
          <PrimaryButton
            testID="log-gym-session-btn"
            label="Log gym session"
            onPress={() => router.push('/entry/gym-session')}
          />
          <View style={styles.filters}>
            <Chip
              testID="gym-filter-all"
              label="All"
              selected={focusFilter === 'all'}
              onPress={() => setFocusFilter('all')}
            />
            {GYM_FOCUS_OPTIONS.map((opt) => (
              <Chip
                key={opt.value}
                testID={`gym-filter-${opt.value}`}
                label={opt.label}
                selected={focusFilter === opt.value}
                onPress={() => setFocusFilter(opt.value)}
              />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );

  const renderItem = ({ item }: { item: GymSession }) => (
    <Pressable
      testID={`gym-session-row-${item.id}`}
      onPress={() => router.push({ pathname: '/entry/gym-session', params: { sessionId: item.id } })}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: tokens.border.hairline },
        pressed && { backgroundColor: tokens.bg.surfaceRaised },
      ]}
    >
      <View style={styles.rowTop}>
        <Text style={[typography.routeTitle, styles.gymName, { color: tokens.text.primary }]} numberOfLines={1}>
          {item.gymName}
        </Text>
        <View style={[styles.tag, shape.tag, { borderColor: tokens.border.strong }]}>
          <Text style={[typography.microLabel, { color: tokens.text.primary }]}>
            {GYM_FOCUS_LABEL[item.focus].toUpperCase()}
          </Text>
        </View>
      </View>
      <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
        {[
          formatDate(item.dateIso),
          formatDuration(item.durationMinutes),
          item.disciplines.map((d) => GYM_DISCIPLINE_LABEL[d]).join(' / ') || undefined,
          item.visibility.toUpperCase(),
        ]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      {item.notes ? (
        <Text style={[typography.bodyEditorial, { color: tokens.text.primary }]} numberOfLines={2}>
          {item.notes}
        </Text>
      ) : null}
    </Pressable>
  );

  return (
    <FlatList
      decelerationRate={scrollRate}
      data={filtered}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={listHeader}
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
            {gymSessions.length
              ? 'No gym sessions match that focus.'
              : 'No gym sessions yet.'}
          </Text>
          {!gymSessions.length ? (
            <PrimaryButton
              testID="log-gym-session-btn"
              label="Log gym session"
              onPress={() => router.push('/entry/gym-session')}
            />
          ) : null}
        </View>
      }
      renderItem={renderItem}
      contentContainerStyle={{ paddingBottom: tabBarSpace(insets.bottom) }}
    />
  );
}

const styles = StyleSheet.create({
  controls: {
    paddingTop: primitives.spacing.lg,
    paddingHorizontal: primitives.spacing.md,
    paddingBottom: primitives.spacing.sm,
    gap: primitives.spacing.sm,
  },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: primitives.spacing.xs,
  },
  row: {
    paddingHorizontal: primitives.spacing.md,
    paddingVertical: primitives.spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
  },
  gymName: {
    flex: 1,
  },
  tag: {
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  empty: {
    padding: primitives.spacing.xxl,
    gap: primitives.spacing.lg,
    alignItems: 'center',
  },
});

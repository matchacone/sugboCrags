import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Input } from '../src/components/logbook/formParts';
import { FollowButton } from '../src/components/social/FollowButton';
import { StateView } from '../src/components/ui/M3';
import { InstrumentButton } from '../src/components/ui/Primitives';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../src/components/ui/SheetHeader';
import type { ClimberProfile } from '../src/lib/social-types';
import { useCommunity } from '../src/state/CommunityState';
import { TOUCH_TARGET_MIN } from '../src/theme/layout';
import { useTheme } from '../src/theme/ThemeProvider';
import { m3Typography, primitives } from '../src/theme/tokens';

const SEARCH_DELAY_MS = 300;

/** Find climbers, answer follow requests, and see who follows whom. */
export default function ClimbersScreen() {
  const { colorScheme, scrollRate, showToast } = useTheme();
  const router = useRouter();
  const { available, follows, followsLoaded, loading, refresh, search, approve, removeFollower } = useCommunity();
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ query: string; list: ClimberProfile[] | null } | null>(null);
  const term = query.trim();
  const searching = term.length >= 2;

  // Requests may have arrived since the Feed was read.
  useEffect(() => refresh(), [refresh]);

  useEffect(() => {
    if (!searching) return;
    let active = true;
    const timer = setTimeout(() => {
      void search(term).then((list) => {
        if (active) setFound({ query: term, list });
      });
    }, SEARCH_DELAY_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [term, searching, search]);

  const result = searching && found?.query === term ? found : null;
  const muted = [m3Typography.bodyMedium, { color: colorScheme.onSurfaceVariant }];
  const heading = (title: string) => (
    <Text accessibilityRole="header" style={[m3Typography.titleMedium, { color: colorScheme.onSurface }]}>
      {title}
    </Text>
  );
  /** One change at a time, so a second tap cannot undo the first. */
  const run = async (id: string, action: (climberId: string) => Promise<boolean>) => {
    setBusy(id);
    const done = await action(id);
    setBusy(null);
    if (!done) showToast({ message: 'Could not update. Check your connection.' });
  };
  const row = (climber: ClimberProfile, actions: React.ReactNode) => (
    <View key={climber.id} style={styles.row}>
      <Pressable
        testID={`climber-row-${climber.handle}`}
        style={styles.name}
        accessibilityRole="button"
        accessibilityLabel={`Open ${climber.displayName}’s page`}
        onPress={() => router.push({ pathname: '/climber/[climberId]', params: { climberId: climber.id } })}
      >
        <Text style={[m3Typography.titleMedium, { color: colorScheme.onSurface }]} numberOfLines={1}>
          {climber.displayName}
        </Text>
        <Text style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]} numberOfLines={1}>
          @{climber.handle}
        </Text>
      </Pressable>
      {actions}
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colorScheme.surface }]}>
      <SheetHeader label="Climbers" onClose={() => router.back()} />
      <ScrollView
        decelerationRate={scrollRate}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        {!available ? (
          <StateView variant="empty" title="Sign in to find climbers" />
        ) : (
          <>
            <Input
              label="Search by name or handle"
              placeholder="Search by name or handle"
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={40}
            />
            {searching ? (
              !result ? (
                <Text style={muted}>Searching…</Text>
              ) : !result.list ? (
                <Text style={muted}>Could not search. Check your connection.</Text>
              ) : result.list.length ? (
                result.list.map((c) => row(c, <FollowButton climber={c} />))
              ) : (
                <Text style={muted}>No climbers found.</Text>
              )
            ) : !followsLoaded ? (
              loading ? (
                <Text style={muted}>Loading…</Text>
              ) : (
                <>
                  <Text style={muted}>Could not load. Check your connection.</Text>
                  <InstrumentButton testID="climbers-retry" label="Try again" onPress={refresh} />
                </>
              )
            ) : (
              <>
                {follows.requests.length ? heading('Follow requests') : null}
                {follows.requests.map((c) =>
                  row(
                    c,
                    <>
                      <InstrumentButton
                        testID={`approve-${c.handle}`}
                        label="Approve"
                        accessibilityLabel={`Approve @${c.handle}`}
                        compact
                        disabled={!!busy}
                        onPress={() => void run(c.id, approve)}
                      />
                      <InstrumentButton
                        testID={`decline-${c.handle}`}
                        label="Decline"
                        accessibilityLabel={`Decline @${c.handle}`}
                        compact
                        disabled={!!busy}
                        onPress={() => void run(c.id, removeFollower)}
                      />
                    </>,
                  ),
                )}
                {heading('Following')}
                {follows.following.length ? (
                  follows.following.map((f) => row(f.climber, <FollowButton climber={f.climber} />))
                ) : (
                  <Text style={muted}>You are not following anyone yet.</Text>
                )}
                {heading('Followers')}
                {follows.followers.length ? (
                  follows.followers.map((c) =>
                    row(
                      c,
                      <InstrumentButton
                        testID={`remove-${c.handle}`}
                        label="Remove"
                        accessibilityLabel={`Remove follower @${c.handle}`}
                        compact
                        disabled={!!busy}
                        onPress={() => void run(c.id, removeFollower)}
                      />,
                    ),
                  )
                ) : (
                  <Text style={muted}>No followers yet.</Text>
                )}
                {follows.followers.length ? (
                  <Text style={muted}>A removed follower can follow a public account again. Blocking stops that.</Text>
                ) : null}
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: {
    paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.md,
    paddingHorizontal: primitives.spacing.lg,
    paddingBottom: primitives.spacing.xl,
    gap: primitives.spacing.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: primitives.spacing.sm },
  name: { flex: 1, minWidth: 0, minHeight: TOUCH_TARGET_MIN, justifyContent: 'center' },
});

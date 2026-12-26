import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { BlockedClimber } from '../../lib/community';
import { useCommunity } from '../../state/CommunityState';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives } from '../../theme/tokens';
import { InstrumentButton } from '../ui/Primitives';

/** Blocked climbers, in Account & Sync. Shown only when there are some. */
export function BlockedSection() {
  const { colorScheme, showToast } = useTheme();
  const { available, loadBlocked, unblock } = useCommunity();
  const [blocked, setBlocked] = useState<BlockedClimber[]>([]);

  useEffect(() => {
    let active = true;
    void loadBlocked().then((list) => {
      if (active && list) setBlocked(list);
    });
    return () => {
      active = false;
    };
  }, [loadBlocked]);

  if (!available || !blocked.length) return null;

  const onUnblock = async (climber: BlockedClimber) => {
    if (await unblock(climber.id)) setBlocked((list) => list.filter((c) => c.id !== climber.id));
    else showToast({ message: 'Could not unblock. Check your connection.' });
  };

  return (
    <View testID="blocked-section" style={styles.root}>
      <Text accessibilityRole="header" style={[m3Typography.titleMedium, { color: colorScheme.onSurface }]}>
        Blocked climbers
      </Text>
      {blocked.map((c) => (
        <View key={c.id} style={styles.row}>
          <Text style={[m3Typography.bodyMedium, styles.name, { color: colorScheme.onSurface }]} numberOfLines={1}>
            {c.displayName}
            {c.handle ? ` · @${c.handle}` : ''}
          </Text>
          <InstrumentButton testID={`unblock-${c.id}`} label="Unblock" compact onPress={() => void onUnblock(c)} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: primitives.spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: primitives.spacing.sm },
  name: { flex: 1 },
});

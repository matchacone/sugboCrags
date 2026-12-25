import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppState } from '../../state/AppState';
import { primitives } from '../../theme/tokens';
import { StateView } from '../ui/M3';

/** A failed read of the logbook, with Retry. Never shown as an empty list. */
export function LoadError({ message }: { message: string }) {
  const { reloadAll } = useAppState();
  return (
    <View testID="load-error" accessibilityLiveRegion="polite" style={styles.wrap}>
      <StateView
        variant="error"
        title="Could not load logbook"
        description={message}
        actionLabel="Retry"
        onAction={() => void reloadAll()}
        actionTestID="load-retry"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingVertical: primitives.spacing.sm,
  },
});

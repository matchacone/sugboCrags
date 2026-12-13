import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppState } from '../../state/AppState';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { InstrumentButton } from '../ui/Primitives';

/** A failed read of the logbook, with Retry. Never shown as an empty list. */
export function LoadError({ message }: { message: string }) {
  const { tokens } = useTheme();
  const { reloadAll } = useAppState();
  return (
    <View testID="load-error" accessibilityLiveRegion="polite" style={styles.wrap}>
      <Text style={[typography.bodyEditorial, { color: tokens.accent.alert }]}>{message}</Text>
      <InstrumentButton testID="load-retry" label="Retry" onPress={() => void reloadAll()} />
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: primitives.spacing.md, alignItems: 'flex-start' } });

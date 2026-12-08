import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';

/**
 * Fixed top of a bottom sheet: handle bar, a short label and a 48dp close button.
 * iOS form sheets draw their own grabber, so the handle is Android-only.
 */
export function SheetHeader({
  label,
  onClose,
  closeLabel = 'Close',
  action,
  showHandle = Platform.OS !== 'ios',
}: {
  label: string;
  onClose: () => void;
  closeLabel?: string;
  /** Optional control left of the close button, e.g. Reset. */
  action?: React.ReactNode;
  showHandle?: boolean;
}) {
  const { tokens } = useTheme();

  return (
    <View style={styles.wrap}>
      {showHandle ? <View testID="sheet-handle" style={[styles.handle, { backgroundColor: tokens.text.muted }]} /> : null}
      <View style={styles.row}>
        <Text style={[typography.microLabel, styles.label, { color: tokens.text.secondary }]} numberOfLines={1}>
          {label}
        </Text>
        {action}
        <Pressable
          testID="sheet-close"
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          style={({ pressed }) => [styles.close, pressed && { backgroundColor: tokens.bg.surfaceRaised }]}
        >
          <X size={22} strokeWidth={1.5} color={tokens.text.primary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: primitives.spacing.sm },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: primitives.radius.xs },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    paddingLeft: primitives.spacing.lg,
    paddingRight: primitives.spacing.xs,
  },
  label: { flex: 1 },
  close: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: primitives.radius.instrument,
  },
});

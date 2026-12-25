import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives } from '../../theme/tokens';
import { m3Shape } from '../../theme/shape';
import { TOUCH_TARGET_MIN } from '../../theme/layout';
import { GlassSurface } from './Glass';

/** Height of the M3 ModalBottomSheet header. Scroll content under it starts with this much top padding. */
export const SHEET_HEADER_HEIGHT = 64;

/**
 * Top of a Material Design 3 ModalBottomSheet: 32x4dp drag handle, titleMedium heading,
 * optional trailing action, and a 48x48dp circular close IconButton.
 */
export function SheetHeader({
  label,
  onClose,
  closeLabel = 'Close',
  action,
  showHandle = Platform.OS !== 'ios',
  glass = true,
}: {
  label: string;
  onClose: () => void;
  closeLabel?: string;
  /** Optional control left of the close button, e.g. Reset. */
  action?: React.ReactNode;
  showHandle?: boolean;
  glass?: boolean;
}) {
  const { colorScheme } = useTheme();

  const body = (
    <>
      {showHandle ? (
        <View
          testID="sheet-handle"
          style={[styles.handle, { backgroundColor: colorScheme.outline }]}
        />
      ) : null}
      <View style={styles.row}>
        <Text
          style={[m3Typography.titleMedium, styles.label, { color: colorScheme.onSurface }]}
          numberOfLines={1}
          accessibilityRole="header"
        >
          {label}
        </Text>
        {action}
        <Pressable
          testID="sheet-close"
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          style={({ pressed }) => [
            styles.close,
            pressed && { backgroundColor: colorScheme.surfaceContainerHigh },
          ]}
        >
          <X size={20} strokeWidth={1.75} color={colorScheme.onSurface} />
        </Pressable>
      </View>
    </>
  );

  return glass ? (
    <GlassSurface edge="bottom" style={[styles.wrap, styles.floating]}>
      {body}
    </GlassSurface>
  ) : (
    <View
      style={[
        styles.wrap,
        {
          borderBottomWidth: 1,
          borderBottomColor: colorScheme.outlineVariant,
        },
      ]}
    >
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: SHEET_HEADER_HEIGHT,
    paddingTop: primitives.spacing.sm,
    justifyContent: 'flex-end',
  },
  floating: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1,
    ...m3Shape.extraLargeTop,
  },
  handle: {
    alignSelf: 'center',
    width: 32,
    height: 4,
    ...m3Shape.full,
    opacity: 0.6,
  },
  row: {
    minHeight: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    paddingLeft: primitives.spacing.lg,
    paddingRight: primitives.spacing.xs,
  },
  label: { flex: 1 },
  close: {
    width: TOUCH_TARGET_MIN,
    height: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
    ...m3Shape.full,
  },
});

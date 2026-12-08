import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { concentric, radius, shape } from '../../theme/shape';
import { GlassSurface } from './Glass';

/** Height of the header. Scroll content under it starts with this much top padding. */
export const SHEET_HEADER_HEIGHT = 60;

/**
 * Top of a bottom sheet: handle bar, a short label and a 48dp close button.
 * It floats over the sheet as glass, so the sheet's scroll content runs under it:
 * pad that content by SHEET_HEADER_HEIGHT. Pass `glass={false}` when the sheet itself is glass.
 * iOS form sheets draw their own grabber, so the handle is Android-only.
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
  const { tokens } = useTheme();

  const body = (
    <>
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
    </>
  );

  return glass ? (
    <GlassSurface edge="bottom" style={[styles.wrap, styles.floating]}>
      {body}
    </GlassSurface>
  ) : (
    <View style={styles.wrap}>{body}</View>
  );
}

const styles = StyleSheet.create({
  wrap: { height: SHEET_HEADER_HEIGHT, paddingTop: primitives.spacing.sm, justifyContent: 'flex-end' },
  // Same top corners as the sheet it sits on.
  floating: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1, ...shape.sheetTop },
  handle: { alignSelf: 'center', width: 36, height: 4, ...shape.hairline },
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
    // 4pt in from the sheet's corner: a full circle on a 48pt button.
    ...concentric(radius.sheet, primitives.spacing.xs),
  },
});

import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WifiOff } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives, typography } from '../../theme/tokens';
import { tabBarSpace, TOUCH_TARGET_MIN } from '../../theme/layout';
import { m3Shape, shape } from '../../theme/shape';

/**
 * Full-width 52dp M3 FilledButton primary CTA (Cebu safety-orange primary fill).
 */
export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  accessibilityLabel,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colorScheme } = useTheme();

  const handlePress = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress();
  };

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.primaryButton,
        {
          backgroundColor: colorScheme.primary,
          opacity: disabled ? 0.38 : pressed ? 0.88 : 1,
        },
        style,
      ]}
    >
      <Text style={[m3Typography.labelLarge, styles.primaryButtonLabel, { color: colorScheme.onPrimary }]}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Secondary M3 Outlined / Tonal action button.
 * Always meets >= 48dp minimum touch target (via minHeight or hitSlop on compact).
 */
export function InstrumentButton({
  label,
  onPress,
  active = false,
  disabled = false,
  icon,
  compact = false,
  onDarkPoster = false,
  accessibilityLabel,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  compact?: boolean;
  onDarkPoster?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colorScheme } = useTheme();
  const posterBorder = active ? colorScheme.onPoster : colorScheme.posterOutline;
  const posterFg = active ? colorScheme.onPoster : colorScheme.onPosterVariant;

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected: active, disabled }}
      onPress={onPress}
      hitSlop={compact ? { top: 6, bottom: 6, left: 6, right: 6 } : undefined}
      style={({ pressed }) => [
        styles.instrumentButton,
        compact ? styles.instrumentCompact : styles.instrumentStandard,
        disabled && { opacity: 0.38 },
        onDarkPoster
          ? {
              backgroundColor:
                pressed || active
                  ? colorScheme.posterSurfaceActive
                  : colorScheme.posterSurface,
              borderColor: posterBorder,
            }
          : {
              backgroundColor: active
                ? colorScheme.primaryContainer
                : pressed
                  ? colorScheme.surfaceContainerHigh
                  : colorScheme.surfaceContainerLow,
              borderColor: active ? colorScheme.primary : colorScheme.outlineVariant,
            },
        style,
      ]}
    >
      {icon ? <View style={styles.iconSlot}>{icon}</View> : null}
      <Text
        style={[
          m3Typography.labelMedium,
          {
            color: onDarkPoster
              ? posterFg
              : active
                ? colorScheme.onPrimaryContainer
                : colorScheme.onSurface,
          },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Compact M3 status chip indicating on-device offline data readiness.
 */
export function OfflinePill({
  label = 'SAVED OFFLINE',
  onDarkPoster = false,
  style,
}: {
  label?: string;
  onDarkPoster?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colorScheme } = useTheme();
  const fg = onDarkPoster ? colorScheme.onPoster : colorScheme.onSurfaceVariant;
  const border = onDarkPoster ? colorScheme.posterOutline : colorScheme.outlineVariant;
  const bg = onDarkPoster ? colorScheme.posterSurface : colorScheme.surfaceContainerHigh;

  return (
    <View
      style={[
        styles.offlinePill,
        { borderColor: border, backgroundColor: bg },
        style,
      ]}
      accessibilityLabel={label}
    >
      <WifiOff size={12} strokeWidth={1.75} color={fg} />
      <Text style={[m3Typography.labelSmall, styles.offlineText, { color: fg }]}>
        {label}
      </Text>
    </View>
  );
}

/**
 * Single-line tabular monospace spec strip.
 */
export function SpecStrip({
  items,
  onDarkPoster = false,
  style,
}: {
  items: string[];
  onDarkPoster?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colorScheme } = useTheme();
  const color = onDarkPoster ? colorScheme.onPosterVariant : colorScheme.onSurfaceVariant;

  return (
    <View style={style}>
      <Text
        style={[typography.specMono, styles.specText, { color }]}
        numberOfLines={1}
      >
        {items.filter(Boolean).join(' · ').toUpperCase()}
      </Text>
    </View>
  );
}

/**
 * Global Material Design 3 Snackbar (inverseSurface / inverseOnSurface / inversePrimary).
 * Floats cleanly above the M3 NavigationBar.
 */
export function UndoToast() {
  const { colorScheme, toast, dismissToast } = useTheme();
  const insets = useSafeAreaInsets();

  if (!toast) {
    return null;
  }

  const handleUndo = () => {
    void Haptics.selectionAsync().catch(() => {});
    const cb = toast.onUndo;
    dismissToast();
    if (cb) {
      void Promise.resolve(cb()).catch(() => {});
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.toastWrapper, { bottom: tabBarSpace(insets.bottom) + primitives.spacing.md }]}
      accessibilityLiveRegion="polite"
    >
      <View
        style={[
          styles.snackbar,
          {
            backgroundColor: colorScheme.inverseSurface,
            borderColor: colorScheme.outlineVariant,
          },
        ]}
      >
        <Text
          style={[m3Typography.bodyMedium, styles.toastMessage, { color: colorScheme.inverseOnSurface }]}
          numberOfLines={2}
        >
          {toast.message}
        </Text>
        {toast.onUndo ? (
          <Pressable
            onPress={handleUndo}
            accessibilityRole="button"
            accessibilityLabel={toast.undoLabel ?? 'Undo'}
            style={({ pressed }) => [styles.toastUndoBtn, pressed && { opacity: 0.72 }]}
          >
            <Text style={[m3Typography.labelLarge, { color: colorScheme.inversePrimary }]}>
              {toast.undoLabel ?? 'UNDO'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  primaryButton: {
    minHeight: 52,
    ...m3Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: primitives.spacing.xl,
  },
  primaryButtonLabel: {
    letterSpacing: 0.4,
  },
  instrumentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    ...m3Shape.full,
  },
  instrumentStandard: {
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: primitives.spacing.lg,
  },
  instrumentCompact: {
    minHeight: 40,
    paddingHorizontal: primitives.spacing.md,
  },
  iconSlot: {
    marginRight: primitives.spacing.xs + 2,
  },
  offlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    ...shape.tag,
    paddingHorizontal: primitives.spacing.sm,
    paddingVertical: primitives.spacing.xs,
    gap: primitives.spacing.xs + 2,
  },
  offlineText: {
    fontSize: 10,
    lineHeight: 12,
    letterSpacing: 0.6,
  },
  specText: {
    letterSpacing: 0.4,
  },
  toastWrapper: {
    position: 'absolute',
    left: primitives.spacing.lg,
    right: primitives.spacing.lg,
    zIndex: 50,
  },
  snackbar: {
    minHeight: TOUCH_TARGET_MIN + 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    ...m3Shape.medium,
    paddingLeft: primitives.spacing.lg,
    paddingRight: primitives.spacing.xs,
    paddingVertical: primitives.spacing.xs,
    gap: primitives.spacing.sm,
  },
  toastMessage: {
    flex: 1,
  },
  toastUndoBtn: {
    minHeight: TOUCH_TARGET_MIN,
    minWidth: TOUCH_TARGET_MIN,
    paddingHorizontal: primitives.spacing.md,
    ...m3Shape.small,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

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
import { primitives, typography } from '../../theme/tokens';
import { TAB_BAR_HEIGHT } from '../../theme/layout';

/**
 * Full-width 52pt safety-orange primary CTA (single orange focal point per screen).
 */
export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { tokens } = useTheme();

  const handlePress = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress();
  };

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.primaryButton,
        {
          backgroundColor: tokens.accent.primary,
          opacity: disabled ? 0.45 : pressed ? 0.88 : 1,
        },
        style,
      ]}
    >
      <Text style={[styles.primaryButtonLabel, { color: tokens.accent.onPrimary }]}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Secondary outline "instrument label" action (1px border, 3px radius, micro caps).
 */
export function InstrumentButton({
  label,
  onPress,
  active = false,
  icon,
  compact = false,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  active?: boolean;
  icon?: React.ReactNode;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { tokens } = useTheme();

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      hitSlop={compact ? 8 : 0}
      style={({ pressed }) => [
        styles.instrumentButton,
        compact ? styles.instrumentCompact : styles.instrumentStandard,
        {
          backgroundColor:
            pressed || active ? tokens.bg.surfaceRaised : 'transparent',
          borderColor: active ? tokens.text.primary : tokens.border.strong,
        },
        style,
      ]}
    >
      {icon ? <View style={styles.iconSlot}>{icon}</View> : null}
      <Text
        style={[
          typography.microLabel,
          { color: active ? tokens.text.primary : tokens.text.secondary },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Compact hairline badge indicating on-device offline data readiness.
 */
export function OfflinePill({
  label = 'SAVED OFFLINE',
  onDarkPoster = false,
}: {
  label?: string;
  onDarkPoster?: boolean;
}) {
  const { tokens } = useTheme();
  const fg = onDarkPoster ? primitives.chalk[100] : tokens.text.secondary;
  const border = onDarkPoster
    ? 'rgba(242, 242, 240, 0.28)'
    : tokens.border.strong;
  const bg = onDarkPoster ? 'rgba(10, 10, 10, 0.55)' : tokens.bg.surface;

  return (
    <View
      style={[
        styles.offlinePill,
        { borderColor: border, backgroundColor: bg },
      ]}
      accessibilityLabel={label}
    >
      <WifiOff size={11} strokeWidth={1.6} color={fg} />
      <Text style={[typography.microLabel, styles.offlineText, { color: fg }]}>
        {label}
      </Text>
    </View>
  );
}

/**
 * Single-line uppercase monospace spec strip (Anduril / basement.studio rhythm).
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
  const { tokens } = useTheme();
  const color = onDarkPoster ? primitives.chalk[200] : tokens.text.secondary;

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
 * Global Undo toast rendered above the 4-tab bottom bar.
 */
export function UndoToast() {
  const { tokens, toast, dismissToast } = useTheme();
  const insets = useSafeAreaInsets();

  if (!toast) {
    return null;
  }

  const handleUndo = () => {
    void Haptics.selectionAsync().catch(() => {});
    const cb = toast.onUndo;
    dismissToast();
    if (cb) {
      void cb();
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.toastWrapper, { bottom: insets.bottom + TAB_BAR_HEIGHT + primitives.spacing.md }]}
      accessibilityLiveRegion="polite"
    >
      <View
        style={[
          styles.toastCard,
          {
            backgroundColor: tokens.bg.surfaceRaised,
            borderColor: tokens.border.strong,
          },
        ]}
      >
        <Text
          style={[typography.routeTitle, styles.toastMessage, { color: tokens.text.primary }]}
          numberOfLines={2}
        >
          {toast.message}
        </Text>
        {toast.onUndo ? (
          <Pressable
            onPress={handleUndo}
            accessibilityRole="button"
            hitSlop={8}
            style={({ pressed }) => [styles.toastUndoBtn, pressed && { backgroundColor: tokens.bg.interactive }]}
          >
            <Text style={[typography.microLabel, { color: tokens.accent.primary }]}>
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
    height: 52,
    borderRadius: primitives.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: primitives.spacing.lg,
  },
  primaryButtonLabel: {
    fontFamily: typography.displayHero.fontFamily,
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  instrumentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: primitives.radius.instrument,
  },
  instrumentStandard: {
    minHeight: 48,
    paddingHorizontal: primitives.spacing.md,
  },
  instrumentCompact: {
    minHeight: 34,
    paddingHorizontal: 10,
  },
  iconSlot: {
    marginRight: 6,
  },
  offlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: primitives.radius.instrument,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 6,
  },
  offlineText: {
    fontSize: 10,
    lineHeight: 12,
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
  toastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: primitives.radius.sm,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: 14,
    gap: primitives.spacing.md,
  },
  toastMessage: {
    flex: 1,
    fontSize: 14,
  },
  toastUndoBtn: {
    minHeight: 36,
    minWidth: 48,
    paddingHorizontal: primitives.spacing.sm,
    borderRadius: primitives.radius.instrument,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

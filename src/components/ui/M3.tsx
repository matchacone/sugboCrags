import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, ArrowLeft, Check, Inbox } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives } from '../../theme/tokens';
import { m3Shape } from '../../theme/shape';
import { TOUCH_TARGET_MIN } from '../../theme/layout';

/**
 * Material Design 3 TopAppBar (small, center-aligned, or large).
 * Handles top safe-area inset cleanly for edge-to-edge rendering.
 */
export function TopAppBar({
  title,
  subtitle,
  onBack,
  backLabel = 'Go back',
  leading,
  trailing,
  variant = 'small',
  elevated = false,
  includeTopInset = true,
  style,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  variant?: 'small' | 'center' | 'large';
  elevated?: boolean;
  includeTopInset?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colorScheme } = useTheme();
  const insets = useSafeAreaInsets();
  const bg = elevated ? colorScheme.surfaceContainer : colorScheme.surface;

  const navSlot = leading ?? (
    onBack ? (
      <IconButton
        onPress={onBack}
        accessibilityLabel={backLabel}
        icon={<ArrowLeft size={22} strokeWidth={1.75} color={colorScheme.onSurface} />}
      />
    ) : null
  );

  return (
    <View
      style={[
        styles.topBar,
        {
          backgroundColor: bg,
          paddingTop: includeTopInset ? insets.top + primitives.spacing.xs : primitives.spacing.xs,
          borderBottomColor: colorScheme.outlineVariant,
          borderBottomWidth: elevated ? 1 : 0,
        },
        style,
      ]}
    >
      <View style={styles.topBarRow}>
        {navSlot || variant === 'center' ? (
          <View style={styles.topBarSide}>
            {navSlot}
          </View>
        ) : null}
        {variant !== 'large' ? (
          <View
            style={[
              styles.topBarTitleWrap,
              !navSlot && variant !== 'center' && styles.topBarTitleFlush,
              variant === 'center' && styles.topBarTitleCenter,
            ]}
          >
            <Text
              style={[m3Typography.titleLarge, { color: colorScheme.onSurface }]}
              numberOfLines={1}
              accessibilityRole="header"
            >
              {title}
            </Text>
            {subtitle ? (
              <Text
                style={[m3Typography.bodySmall, { color: colorScheme.onSurfaceVariant }]}
                numberOfLines={1}
              >
                {subtitle}
              </Text>
            ) : null}
          </View>
        ) : (
          <View style={styles.topBarSpacer} />
        )}
        {trailing || variant === 'center' ? (
          <View style={[styles.topBarSide, styles.topBarTrailing]}>
            {trailing}
          </View>
        ) : null}
      </View>
      {variant === 'large' ? (
        <View style={styles.topBarLargeTitle}>
          <Text
            style={[m3Typography.headlineMedium, { color: colorScheme.onSurface }]}
            accessibilityRole="header"
          >
            {title}
          </Text>
          {subtitle ? (
            <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurfaceVariant }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * Material Design 3 FilledButton (high-emphasis primary CTA).
 */
export function FilledButton({
  label,
  onPress,
  icon,
  disabled = false,
  compact = false,
  accessibilityLabel,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  icon?: React.ReactNode;
  disabled?: boolean;
  compact?: boolean;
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
      disabled={disabled}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.buttonBase,
        compact ? styles.buttonCompact : styles.buttonStandard,
        {
          backgroundColor: colorScheme.primary,
          opacity: disabled ? 0.38 : pressed ? 0.88 : 1,
        },
        style,
      ]}
    >
      {icon ? <View style={styles.buttonIcon}>{icon}</View> : null}
      <Text
        style={[m3Typography.labelLarge, { color: colorScheme.onPrimary }]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Material Design 3 FilledTonalButton (medium-emphasis secondary action).
 */
export function FilledTonalButton({
  label,
  onPress,
  icon,
  tone = 'secondary',
  disabled = false,
  compact = false,
  accessibilityLabel,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  icon?: React.ReactNode;
  tone?: 'primary' | 'secondary' | 'surface';
  disabled?: boolean;
  compact?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colorScheme } = useTheme();
  const bg =
    tone === 'primary'
      ? colorScheme.primaryContainer
      : tone === 'surface'
        ? colorScheme.surfaceContainerHigh
        : colorScheme.secondaryContainer;
  const fg =
    tone === 'primary'
      ? colorScheme.onPrimaryContainer
      : tone === 'surface'
        ? colorScheme.onSurface
        : colorScheme.onSecondaryContainer;

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.buttonBase,
        compact ? styles.buttonCompact : styles.buttonStandard,
        {
          backgroundColor: bg,
          opacity: disabled ? 0.38 : pressed ? 0.84 : 1,
        },
        style,
      ]}
    >
      {icon ? <View style={styles.buttonIcon}>{icon}</View> : null}
      <Text style={[m3Typography.labelLarge, { color: fg }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Material Design 3 OutlinedButton.
 */
export function OutlinedButton({
  label,
  onPress,
  icon,
  active = false,
  disabled = false,
  compact = false,
  accessibilityLabel,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  icon?: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
  compact?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colorScheme } = useTheme();

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled, selected: active }}
      style={({ pressed }) => [
        styles.buttonBase,
        compact ? styles.buttonCompact : styles.buttonStandard,
        styles.outlinedBorder,
        {
          borderColor: active ? colorScheme.primary : colorScheme.outline,
          backgroundColor: active
            ? colorScheme.primaryContainer
            : pressed
              ? colorScheme.surfaceContainerHigh
              : 'transparent',
          opacity: disabled ? 0.38 : 1,
        },
        style,
      ]}
    >
      {icon ? <View style={styles.buttonIcon}>{icon}</View> : null}
      <Text
        style={[
          m3Typography.labelLarge,
          { color: active ? colorScheme.onPrimaryContainer : colorScheme.onSurface },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Material Design 3 IconButton (strict 48x48dp minimum touch target).
 */
export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  variant = 'standard',
  disabled = false,
  style,
  testID,
}: {
  icon: React.ReactNode;
  onPress: () => void;
  accessibilityLabel: string;
  variant?: 'standard' | 'filled' | 'tonal' | 'outlined';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colorScheme } = useTheme();

  const bgForVariant = (pressed: boolean) => {
    if (variant === 'filled') return colorScheme.primary;
    if (variant === 'tonal') return colorScheme.surfaceContainerHigh;
    return pressed ? colorScheme.surfaceContainerHigh : 'transparent';
  };

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.iconButton,
        {
          backgroundColor: bgForVariant(pressed),
          borderWidth: variant === 'outlined' ? 1 : 0,
          borderColor: colorScheme.outline,
          opacity: disabled ? 0.38 : pressed && variant !== 'standard' ? 0.85 : 1,
        },
        style,
      ]}
    >
      {icon}
    </Pressable>
  );
}

/**
 * Material Design 3 ElevatedCard (tonal surfaceContainerLow + subtle outlineVariant rim).
 */
export function ElevatedCard({
  children,
  onPress,
  accessibilityLabel,
  style,
  testID,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colorScheme } = useTheme();

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: pressed
              ? colorScheme.surfaceContainerHigh
              : colorScheme.surfaceContainerLow,
            borderColor: colorScheme.outlineVariant,
          },
          style,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View
      testID={testID}
      style={[
        styles.card,
        {
          backgroundColor: colorScheme.surfaceContainerLow,
          borderColor: colorScheme.outlineVariant,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/**
 * Material Design 3 OutlinedCard (surface + outlineVariant border).
 */
export function OutlinedCard({
  children,
  onPress,
  accessibilityLabel,
  style,
  testID,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colorScheme } = useTheme();

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: pressed ? colorScheme.surfaceContainerHigh : colorScheme.surface,
            borderColor: colorScheme.outlineVariant,
          },
          style,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View
      testID={testID}
      style={[
        styles.card,
        {
          backgroundColor: colorScheme.surface,
          borderColor: colorScheme.outlineVariant,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/**
 * Material Design 3 FilterChip with >= 48dp effective touch target and selected checkmark.
 */
export function FilterChip({
  label,
  selected,
  onPress,
  icon,
  showCheck = true,
  disabled = false,
  accessibilityLabel,
  style,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: React.ReactNode;
  showCheck?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colorScheme } = useTheme();

  return (
    <Pressable
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [
        styles.filterChip,
        {
          backgroundColor: selected
            ? colorScheme.primaryContainer
            : pressed
              ? colorScheme.surfaceContainerHigh
              : colorScheme.surfaceContainerLow,
          borderColor: selected ? colorScheme.primary : colorScheme.outlineVariant,
          opacity: disabled ? 0.38 : 1,
        },
        style,
      ]}
    >
      {selected && showCheck ? (
        <Check size={14} strokeWidth={2.2} color={colorScheme.onPrimaryContainer} />
      ) : (
        icon ?? null
      )}
      <Text
        style={[
          m3Typography.labelMedium,
          {
            color: selected
              ? colorScheme.onPrimaryContainer
              : colorScheme.onSurfaceVariant,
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
 * Material Design 3 FloatingActionButton (standard 56x56 or extended with label).
 */
export function M3Fab({
  icon,
  label,
  onPress,
  accessibilityLabel,
  emphasis = 'primary',
  style,
  testID,
}: {
  icon: React.ReactNode;
  label?: string;
  onPress: () => void;
  accessibilityLabel: string;
  emphasis?: 'primary' | 'container';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colorScheme } = useTheme();
  const bg = emphasis === 'primary' ? colorScheme.primary : colorScheme.primaryContainer;
  const fg = emphasis === 'primary' ? colorScheme.onPrimary : colorScheme.onPrimaryContainer;

  const handlePress = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress();
  };

  return (
    <Pressable
      testID={testID}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.fab,
        label ? styles.fabExtended : styles.fabStandard,
        {
          backgroundColor: bg,
          opacity: pressed ? 0.88 : 1,
        },
        style,
      ]}
    >
      {icon}
      {label ? (
        <Text style={[m3Typography.labelLarge, { color: fg }]} numberOfLines={1}>
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

/**
 * Material Design 3 unified loading, empty, and error state view.
 */
export function StateView({
  variant,
  title,
  description,
  icon,
  actionLabel,
  onAction,
  actionTestID,
  style,
  testID,
}: {
  variant: 'loading' | 'empty' | 'error';
  title: string;
  description?: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  actionTestID?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colorScheme } = useTheme();
  const isError = variant === 'error';

  return (
    <View
      testID={testID}
      accessibilityRole={isError ? 'alert' : undefined}
      style={[
        styles.stateContainer,
        {
          backgroundColor: isError
            ? colorScheme.errorContainer
            : colorScheme.surfaceContainerLow,
          borderColor: isError ? colorScheme.error : colorScheme.outlineVariant,
        },
        style,
      ]}
    >
      {variant === 'loading' ? (
        <ActivityIndicator size="small" color={colorScheme.primary} />
      ) : (
        <View
          style={[
            styles.stateIconWrap,
            {
              backgroundColor: isError
                ? colorScheme.surfaceContainerLowest
                : colorScheme.surfaceContainerHigh,
            },
          ]}
        >
          {icon ??
            (isError ? (
              <AlertCircle size={22} strokeWidth={1.75} color={colorScheme.error} />
            ) : (
              <Inbox size={22} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
            ))}
        </View>
      )}
      <Text
        accessibilityRole="header"
        style={[
          m3Typography.titleMedium,
          styles.stateTitle,
          { color: isError ? colorScheme.onErrorContainer : colorScheme.onSurface },
        ]}
      >
        {title}
      </Text>
      {description ? (
        <Text
          style={[
            m3Typography.bodyMedium,
            styles.stateDescription,
            { color: isError ? colorScheme.onErrorContainer : colorScheme.onSurfaceVariant },
          ]}
        >
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <View style={styles.stateAction}>
          {isError ? (
            <FilledButton testID={actionTestID} label={actionLabel} onPress={onAction} compact />
          ) : (
            <FilledTonalButton testID={actionTestID} label={actionLabel} onPress={onAction} tone="primary" compact />
          )}
        </View>
      ) : null}
    </View>
  );
}

/**
 * Standardized M3 section label with optional trailing action.
 */
export function SectionLabel({
  title,
  trailing,
  style,
}: {
  title: string;
  trailing?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colorScheme } = useTheme();
  return (
    <View style={[styles.sectionLabelRow, style]}>
      <Text
        style={[m3Typography.titleSmall, { color: colorScheme.onSurfaceVariant }]}
        accessibilityRole="header"
      >
        {title}
      </Text>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    width: '100%',
    paddingHorizontal: primitives.spacing.xs,
    paddingBottom: primitives.spacing.xs,
  },
  topBarRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.xs,
  },
  topBarSide: {
    minWidth: TOUCH_TARGET_MIN,
    flexDirection: 'row',
    alignItems: 'center',
  },
  topBarTrailing: {
    justifyContent: 'flex-end',
  },
  topBarTitleWrap: {
    flex: 1,
    paddingHorizontal: primitives.spacing.xs,
  },
  topBarTitleFlush: {
    paddingLeft: primitives.spacing.md,
  },
  topBarTitleCenter: {
    alignItems: 'center',
  },
  topBarSpacer: {
    flex: 1,
  },
  topBarLargeTitle: {
    paddingHorizontal: primitives.spacing.md,
    paddingTop: primitives.spacing.xs,
    paddingBottom: primitives.spacing.sm,
    gap: primitives.spacing.xs,
  },
  buttonBase: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    ...m3Shape.full,
  },
  buttonStandard: {
    minHeight: 52,
    paddingHorizontal: primitives.spacing.xl,
  },
  buttonCompact: {
    minHeight: TOUCH_TARGET_MIN,
    paddingHorizontal: primitives.spacing.lg,
  },
  outlinedBorder: {
    borderWidth: 1,
  },
  buttonIcon: {
    marginRight: primitives.spacing.sm,
  },
  iconButton: {
    width: TOUCH_TARGET_MIN,
    height: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
    ...m3Shape.full,
  },
  card: {
    borderWidth: 1,
    ...m3Shape.large,
    padding: primitives.spacing.lg,
  },
  filterChip: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: primitives.spacing.xs,
    paddingHorizontal: primitives.spacing.md,
    paddingVertical: primitives.spacing.xs,
    borderWidth: 1,
    ...m3Shape.small,
  },
  fab: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    ...m3Shape.large,
  },
  fabStandard: {
    width: 56,
    height: 56,
  },
  fabExtended: {
    paddingHorizontal: primitives.spacing.lg,
    gap: primitives.spacing.sm,
  },
  stateContainer: {
    borderWidth: 1,
    ...m3Shape.large,
    padding: primitives.spacing.xl,
    alignItems: 'center',
    gap: primitives.spacing.sm,
  },
  stateIconWrap: {
    width: TOUCH_TARGET_MIN,
    height: TOUCH_TARGET_MIN,
    alignItems: 'center',
    justifyContent: 'center',
    ...m3Shape.full,
    marginBottom: primitives.spacing.xs,
  },
  stateTitle: {
    textAlign: 'center',
  },
  stateDescription: {
    textAlign: 'center',
    maxWidth: 300,
  },
  stateAction: {
    marginTop: primitives.spacing.sm,
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.sm,
  },
});

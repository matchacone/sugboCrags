import type { ViewStyle } from 'react-native';
import { primitives } from './tokens';

/**
 * Material Design 3 Shape Scale + legacy SugboCrags shape aliases.
 * See docs/design-system.md §5.
 */
export const m3Radius = {
  none: 0,
  extraSmall: 4,
  small: 8,
  medium: 12,
  large: 16,
  extraLarge: 28,
  full: primitives.radius.pill,
} as const;

export const radius = {
  /** Sheet handle, colour swatches. */
  hairline: primitives.radius.xs,
  /** Grade badges and small outlined tags. */
  tag: 6,
  /** Filter chips and compact M3 containers. */
  chip: m3Radius.small,
  /** Buttons, inputs, search controls. */
  control: m3Radius.medium,
  /** Cards, dialogs, snackbar, FAB. */
  card: m3Radius.large,
  /** Top corners of bottom sheets. */
  sheet: m3Radius.extraLarge,
  /** Capsules, pills, active nav indicator. */
  pill: m3Radius.full,
} as const;

/** iOS draws these as continuous (squircle) corners. Android ignores the key and rounds as usual. */
const continuous = { borderCurve: 'continuous' } as const satisfies ViewStyle;

/** Material Design 3 shape presets, ready to spread into StyleSheet styles. */
export const m3Shape = {
  none: { borderRadius: m3Radius.none, ...continuous },
  extraSmall: { borderRadius: m3Radius.extraSmall, ...continuous },
  small: { borderRadius: m3Radius.small, ...continuous },
  medium: { borderRadius: m3Radius.medium, ...continuous },
  large: { borderRadius: m3Radius.large, ...continuous },
  extraLarge: { borderRadius: m3Radius.extraLarge, ...continuous },
  extraLargeTop: {
    borderTopLeftRadius: m3Radius.extraLarge,
    borderTopRightRadius: m3Radius.extraLarge,
    ...continuous,
  },
  full: { borderRadius: m3Radius.full, ...continuous },
} as const satisfies Record<string, ViewStyle>;

/** Legacy SugboCrags aliases backed by the M3 shape scale. */
export const shape = {
  hairline: { borderRadius: radius.hairline, ...continuous },
  tag: { borderRadius: radius.tag, ...continuous },
  chip: m3Shape.small,
  control: m3Shape.medium,
  card: m3Shape.large,
  pill: m3Shape.full,
  sheetTop: m3Shape.extraLargeTop,
} as const satisfies Record<string, ViewStyle>;

/** Corner for a rounded element inside a rounded container: outer radius minus the gap between them. */
export function concentric(outer: number, inset: number): ViewStyle {
  return { borderRadius: Math.max(outer - inset, 0), ...continuous };
}

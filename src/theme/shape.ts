import type { ViewStyle } from 'react-native';
import { primitives } from './tokens';

/**
 * Corner radius scale. One set for the whole app; see docs/design-system.md, "Glass and curvature".
 * `hairline` and `pill` come from tokens.ts; the steps between are sized for iOS continuous corners.
 */
export const radius = {
  /** Sheet handle, colour swatches. */
  hairline: primitives.radius.xs,
  /** Grade badges and small outlined tags. */
  tag: 6,
  /** Chips, buttons, inputs: anything you tap or type in. */
  control: 12,
  /** Floating cards: the toast. */
  card: 16,
  /** Top corners of bottom sheets. */
  sheet: 28,
  /** Capsules: the floating tab bar. */
  pill: primitives.radius.pill,
} as const;

/** iOS draws these as continuous (squircle) corners. Android ignores the key and rounds as usual. */
const continuous = { borderCurve: 'continuous' } as const satisfies ViewStyle;

/** Radius plus continuous curve, ready to spread into a style. */
export const shape = {
  hairline: { borderRadius: radius.hairline, ...continuous },
  tag: { borderRadius: radius.tag, ...continuous },
  control: { borderRadius: radius.control, ...continuous },
  card: { borderRadius: radius.card, ...continuous },
  pill: { borderRadius: radius.pill, ...continuous },
  sheetTop: {
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    ...continuous,
  },
} as const satisfies Record<string, ViewStyle>;

/** Corner for a rounded element inside a rounded container: outer radius minus the gap between them. */
export function concentric(outer: number, inset: number): ViewStyle {
  return { borderRadius: Math.max(outer - inset, 0), ...continuous };
}

import type { ThemeTokens } from './tokens';

/**
 * How a glass surface is drawn.
 * - `liquid`: iOS 26+ Liquid Glass (expo-glass-effect).
 * - `blur`: iOS below 26, a system blur under a token tint.
 * - `tint`: Android, a near-solid token tint with no blur.
 * - `solid`: Reduce Transparency is on; fully opaque.
 */
export type GlassMode = 'liquid' | 'blur' | 'tint' | 'solid';

/**
 * Tint opacity per mode. Set so text.secondary and accent.primary stay at 4.5:1 or better over the
 * busiest thing that can sit behind: without blur, a pixel of the opposite ink; with blur, a half-ink mix.
 * tests/unit/glass.test.ts checks the numbers.
 */
const TINT_ALPHA: Record<GlassMode, { dark: number; light: number }> = {
  liquid: { dark: 0.55, light: 0.6 },
  blur: { dark: 0.8, light: 0.9 },
  tint: { dark: 0.985, light: 0.985 }, // no blur on Android: near-opaque so rows do not ghost through
  solid: { dark: 1, light: 1 },
};

/** "#141414" + 0.8 -> "rgba(20, 20, 20, 0.8)". */
export function hexAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Extra tint for big surfaces (a whole sheet): they read as thicker, and controls sit on them. */
const THICK_BOOST = 0.04;

export function glassAlpha(tokens: ThemeTokens, mode: GlassMode, thick = false): number {
  const base = TINT_ALPHA[mode][tokens.isDark ? 'dark' : 'light'];
  return thick ? Math.min(1, base + THICK_BOOST) : base;
}

/** Tint and edge colours for a glass surface, from theme tokens only. */
export function glassFill(tokens: ThemeTokens, mode: GlassMode, thick = false): { tint: string; edge: string } {
  return {
    tint: hexAlpha(tokens.bg.surface, glassAlpha(tokens, mode, thick)),
    edge: tokens.border.strong,
  };
}

import { glassAlpha, hexAlpha, type GlassMode } from '../../src/theme/glass';
import { concentric, radius, shape } from '../../src/theme/shape';
import { themes, type ThemeTokens } from '../../src/theme/tokens';

type Rgb = [number, number, number];

const rgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (top: Rgb, under: Rgb, alpha: number): Rgb =>
  top.map((c, i) => c * alpha + (under[i] ?? 0) * (1 - alpha)) as Rgb;
const luminance = (c: Rgb) => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

/** The busiest thing behind the glass: the theme's own ink, at full strength or blurred to a half mix. */
function glassBackground(tokens: ThemeTokens, mode: GlassMode): Rgb {
  const ink = rgb(tokens.text.primary);
  const canvas = rgb(tokens.bg.canvas);
  const behind = mode === 'blur' ? mix(ink, canvas, 0.5) : ink;
  return mix(rgb(tokens.bg.surface), behind, glassAlpha(tokens, mode));
}

describe('glass fallbacks keep text readable', () => {
  const modes: GlassMode[] = ['blur', 'tint', 'solid'];
  for (const tokens of Object.values(themes)) {
    for (const mode of modes) {
      it(`${tokens.name} / ${mode}: labels and the accent reach 4.5:1 over the busiest backdrop`, () => {
        const bg = glassBackground(tokens, mode);
        for (const text of [tokens.text.primary, tokens.text.secondary, tokens.accent.primary]) {
          expect(contrast(rgb(text), bg)).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  }

  it('builds rgba from a token hex', () => {
    expect(hexAlpha('#141414', 0.8)).toBe('rgba(20, 20, 20, 0.8)');
  });
});

describe('shape', () => {
  it('every preset is a continuous corner', () => {
    for (const preset of Object.values(shape)) expect(preset.borderCurve).toBe('continuous');
  });

  it('nests radii concentrically and never goes negative', () => {
    expect(concentric(radius.card, 8).borderRadius).toBe(8);
    expect(concentric(radius.control, 20).borderRadius).toBe(0);
  });
});

import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, type ViewProps } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useTheme } from '../../theme/ThemeProvider';
import { glassFill, type GlassMode } from '../../theme/glass';

/** True on iOS 26+ builds that ship the Liquid Glass API. Checked once. */
const LIQUID_GLASS = (() => {
  if (Platform.OS !== 'ios') return false;
  try {
    return isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
  } catch {
    return false;
  }
})();

/** Follows the iOS Reduce Transparency setting. Always false on Android. */
export function useReduceTransparency(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceTransparencyEnabled?.()
      ?.then((on) => {
        if (live) setReduce(on);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceTransparencyChanged', setReduce);
    return () => {
      live = false;
      sub?.remove();
    };
  }, []);
  return reduce;
}

export function useGlassMode(): GlassMode {
  const reduce = useReduceTransparency();
  if (reduce) return 'solid';
  if (LIQUID_GLASS) return 'liquid';
  return Platform.OS === 'ios' ? 'blur' : 'tint';
}

/**
 * Material for floating chrome only: tab bar, sheet headers, toast, pinned filter bars.
 * Never for rows, cards or badges. Give it its shape through `style` (see theme/shape.ts).
 * `edge` picks which sides get the hairline highlight on the fallbacks; Liquid Glass draws its own.
 * `thick` is for a whole sheet: more tint and blur, so the form on it stays clean.
 */
export function GlassSurface({
  edge = 'all',
  thick = false,
  style,
  children,
  ...rest
}: ViewProps & { edge?: 'all' | 'top' | 'bottom' | 'both' | 'none'; thick?: boolean }) {
  const { tokens } = useTheme();
  const mode = useGlassMode();
  const fill = glassFill(tokens, mode, thick);

  if (mode === 'liquid') {
    return (
      <GlassView
        {...rest}
        glassEffectStyle="regular"
        colorScheme={tokens.isDark ? 'dark' : 'light'}
        tintColor={fill.tint}
        style={style}
      >
        {children}
      </GlassView>
    );
  }

  return (
    <View
      {...rest}
      style={[
        style,
        styles.clip,
        EDGES[edge],
        { borderColor: fill.edge },
        mode === 'blur' ? null : { backgroundColor: fill.tint },
      ]}
    >
      {mode === 'blur' ? (
        <>
          <BlurView intensity={thick ? 85 : 60} tint={tokens.isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, styles.inert, { backgroundColor: fill.tint }]} />
        </>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  inert: { pointerEvents: 'none' },
});

const EDGES = StyleSheet.create({
  all: { borderWidth: 1 },
  top: { borderTopWidth: 1 },
  bottom: { borderBottomWidth: 1 },
  /** Top and bottom: a full-width bar. */
  both: { borderTopWidth: 1, borderBottomWidth: 1 },
  none: {},
});

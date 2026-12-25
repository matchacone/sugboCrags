import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import Animated, {
  Easing,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, Path } from 'react-native-svg';
import { fonts, primitives } from '../../theme/tokens';

// The brand mark in its own 476 x 500 units (matches assets/icons/source/splash.svg and BrandMark).
const ROCK = 'M118 500 L150 338 L36 228 L92 52 L196 0 L296 46 L440 500 Z';
const SHADE = 'M296 46 L440 500 L326 500 L298 318 L334 190 Z';
const ROUTE = 'M226 520 L246 372 L136 262 L200 96';
const ANCHOR = { x: 200, y: 96, r: 45, hole: 17 };

/** Height of the mark in the native splash: 900 of 1024 px, shown 160 wide (`imageWidth` in app.json). */
const NATIVE_MARK_HEIGHT = 140.6;
const MARK_HEIGHT = 240;
const CAPTION_GAP = 36;
const CAPTION_HEIGHT = 72;

const SETTLE_MS = 250;
const GROW_MS = 520;
const DRAW_MS = 900;
const HOLD_MS = 700;
const FADE_MS = 260;
/** If the animation never reports back, open the app anyway. */
const RESCUE_MS = 6000;

/**
 * Takes over from the native splash with the same bare rock in the same place, then draws the route
 * to the anchor and fades into the app. `onSettled` fires when the picture is still, so the app can
 * mount without stuttering the line.
 */
export function LaunchScreen({ onSettled }: { onSettled: () => void }) {
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [done, setDone] = useState(false);
  const hidSplashRef = useRef(false);
  const grow = useSharedValue(reduced ? 1 : 0);
  const route = useSharedValue(reduced ? 1 : 0);
  const anchor = useSharedValue(reduced ? 1 : 0);
  const caption = useSharedValue(reduced ? 1 : 0);
  const cover = useSharedValue(1);

  useEffect(() => {
    let active = true;
    let didSettle = false;
    let fade: ReturnType<typeof setTimeout> | undefined;
    const settleOnce = () => {
      if (!active || didSettle) return;
      didSettle = true;
      onSettled();
    };
    const finish = () => {
      if (!active) return;
      clearTimeout(rescue);
      setDone(true);
    };
    const settled = () => {
      if (!active) return;
      settleOnce();
      // A JS timer, so a slow mount holds the fade back instead of skipping it.
      fade = setTimeout(() => {
        if (!active) return;
        cover.set(
          withTiming(0, { duration: FADE_MS, reduceMotion: ReduceMotion.Never }, (finished) => {
            if (finished) runOnJS(finish)();
          }),
        );
      }, HOLD_MS);
    };
    const rescue = setTimeout(() => {
      if (!active) return;
      settleOnce();
      setDone(true);
    }, RESCUE_MS);
    // Let the first frame reach the screen before anything moves.
    const start = setTimeout(() => {
      if (!active) return;
      if (reduced) {
        grow.set(1);
        route.set(1);
        caption.set(1);
        anchor.set(1);
        settled();
        return;
      }
      const out = Easing.bezier(0.2, 0.8, 0.2, 1);
      const inOut = Easing.bezier(0.45, 0, 0.2, 1);
      grow.set(withTiming(1, { duration: GROW_MS, easing: inOut }));
      route.set(withTiming(1, { duration: DRAW_MS, easing: inOut }));
      caption.set(withDelay(DRAW_MS - 200, withTiming(1, { duration: 380, easing: out })));
      anchor.set(
        withDelay(
          DRAW_MS - 120,
          withTiming(1, { duration: 300, easing: out }, (finished) => {
            if (finished) runOnJS(settled)();
          }),
        ),
      );
    }, SETTLE_MS);
    return () => {
      active = false;
      clearTimeout(start);
      clearTimeout(fade);
      clearTimeout(rescue);
    };
  }, [anchor, caption, cover, grow, onSettled, reduced, route]);

  // Points per logo unit (clamped so 0-width initial frames and wide/short screens never break).
  const safeWidth = Math.min(Math.max(width || 390, 320), 430);
  const maxMarkHeight =
    height > 0 ? Math.max(NATIVE_MARK_HEIGHT, height - CAPTION_GAP - CAPTION_HEIGHT - 120) : MARK_HEIGHT;
  const markHeight = Math.min(MARK_HEIGHT * (safeWidth / 390), maxMarkHeight);
  const unit = markHeight / 500;
  const box = { width: 476 * unit, height: 500 * unit };
  const nativeScale = NATIVE_MARK_HEIGHT / box.height;
  // The caption pushes the mark above centre; the native splash shows it dead centre.
  const lift = (CAPTION_GAP + CAPTION_HEIGHT) / 2;
  // The route only ever climbs, so a mask sliding up reveals it. Moving views is far cheaper than
  // repainting an SVG on every frame.
  const travel = box.height - ANCHOR.y * unit;

  const coverStyle = useAnimatedStyle(() => ({ opacity: cover.get() }));
  const growStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: lift * (1 - grow.get()) },
      { scale: nativeScale + (1 - nativeScale) * grow.get() },
    ],
  }));
  const maskStyle = useAnimatedStyle(() => ({ transform: [{ translateY: travel * (1 - route.get()) }] }));
  const lineStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -travel * (1 - route.get()) }] }));
  const anchorStyle = useAnimatedStyle(() => ({ transform: [{ scale: anchor.get() }] }));
  const captionStyle = useAnimatedStyle(() => ({
    opacity: caption.get(),
    transform: [{ translateY: 12 * (1 - caption.get()) }],
  }));

  if (done) return null;

  const ring = ANCHOR.r * unit;
  const hole = ANCHOR.hole * unit;

  return (
    <Animated.View
      testID="launch-screen"
      accessible
      accessibilityRole="image"
      accessibilityLabel="SugboCrags"
      needsOffscreenAlphaCompositing
      onLayout={() => {
        if (hidSplashRef.current) return;
        hidSplashRef.current = true;
        void SplashScreen.hideAsync().catch(() => {});
      }}
      style={[StyleSheet.absoluteFill, styles.canvas, coverStyle]}
    >
      <StatusBar style="light" />
      <Animated.View style={[box, growStyle]}>
        <Svg width={box.width} height={box.height} viewBox="0 0 476 500">
          <Defs>
            <ClipPath id="launch-rock">
              <Path d={ROCK} />
            </ClipPath>
          </Defs>
          <Path d={ROCK} fill={primitives.chalk[50]} />
          <Path d={SHADE} fill={primitives.chalk[200]} />
          <G clipPath="url(#launch-rock)">
            <Path d={ROUTE} fill="none" stroke={primitives.basalt[950]} strokeWidth={72} strokeMiterlimit={6} />
            <Circle cx={ANCHOR.x} cy={ANCHOR.y} r={60} fill={primitives.basalt[950]} />
          </G>
        </Svg>
        <Animated.View style={[styles.mask, { top: ANCHOR.y * unit, height: travel }, maskStyle]}>
          <Animated.View style={[{ marginTop: -ANCHOR.y * unit }, lineStyle]}>
            <Svg width={box.width} height={box.height} viewBox="0 0 476 500">
              <Path d={ROUTE} fill="none" stroke={primitives.signal[500]} strokeWidth={42} strokeMiterlimit={6} />
            </Svg>
          </Animated.View>
        </Animated.View>
        <Animated.View
          style={[
            styles.anchor,
            {
              left: ANCHOR.x * unit - ring,
              top: ANCHOR.y * unit - ring,
              width: ring * 2,
              height: ring * 2,
              borderRadius: ring,
            },
            anchorStyle,
          ]}
        >
          <View style={[styles.hole, { width: hole * 2, height: hole * 2, borderRadius: hole }]} />
        </Animated.View>
      </Animated.View>
      <Animated.View style={[styles.caption, captionStyle]}>
        <Text allowFontScaling={false} style={styles.name}>
          SUGBOCRAGS
        </Text>
        <Text allowFontScaling={false} style={styles.tagline}>
          Philippine climbing guide
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  canvas: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: CAPTION_GAP,
    overflow: 'hidden',
    backgroundColor: primitives.basalt[950],
  },
  mask: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
  anchor: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: primitives.signal[500],
  },
  hole: { backgroundColor: primitives.basalt[950] },
  caption: { height: CAPTION_HEIGHT, alignItems: 'center', gap: primitives.spacing.sm },
  name: {
    fontFamily: fonts.display,
    fontSize: 38,
    lineHeight: 42,
    letterSpacing: -0.8,
    color: primitives.chalk[100],
  },
  tagline: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 20, color: primitives.chalk[200] },
});

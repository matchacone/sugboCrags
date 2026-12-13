import React from 'react';
import Svg, { Circle, ClipPath, Defs, G, Path, Polyline } from 'react-native-svg';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives } from '../../theme/tokens';

export interface BrandMarkProps {
  size?: number;
  onDarkPoster?: boolean;
}

/**
 * SugboCrags vector mark (matches assets/icons/source/splash.svg):
 * overhanging limestone silhouette with one safety-orange route line to the anchor.
 */
export function BrandMark({ size = 28, onDarkPoster = false }: BrandMarkProps) {
  const { tokens, themeName } = useTheme();
  const darkSurface = onDarkPoster || themeName === 'canopy-dark';

  const rockLight = darkSurface ? primitives.chalk[50] : tokens.text.primary;
  const rockShade = darkSurface ? primitives.chalk[200] : tokens.text.secondary;
  const cutout = darkSurface ? primitives.basalt[950] : tokens.bg.surface;
  const routeAccent = darkSurface ? primitives.signal[500] : tokens.accent.primary;

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 476 500"
      accessibilityRole="image"
      accessibilityLabel="SugboCrags"
      testID="brand-mark"
    >
      <Defs>
        <ClipPath id="brand-mark-rock">
          <Path d="M118 500 L150 338 L36 228 L92 52 L196 0 L296 46 L440 500 Z" />
        </ClipPath>
      </Defs>
      <G>
        <Path
          d="M118 500 L150 338 L36 228 L92 52 L196 0 L296 46 L440 500 Z"
          fill={rockLight}
        />
        <Path
          d="M296 46 L440 500 L326 500 L298 318 L334 190 Z"
          fill={rockShade}
        />
        <G clipPath="url(#brand-mark-rock)">
          <Polyline
            points="226,520 246,372 136,262 200,96"
            fill="none"
            stroke={cutout}
            strokeWidth={72}
            strokeLinejoin="miter"
            strokeMiterlimit={6}
          />
          <Circle cx={200} cy={96} r={60} fill={cutout} />
          <Polyline
            points="226,520 246,372 136,262 200,96"
            fill="none"
            stroke={routeAccent}
            strokeWidth={42}
            strokeLinejoin="miter"
            strokeMiterlimit={6}
          />
          <Circle cx={200} cy={96} r={45} fill={routeAccent} />
          <Circle cx={200} cy={96} r={17} fill={cutout} />
        </G>
      </G>
    </Svg>
  );
}

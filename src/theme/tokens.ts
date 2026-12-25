/**
 * SugboCrags Material Design 3 & Three-Layer Design Token Architecture
 *
 * Layer 1: Primitive palette, spacing (4/8dp grid), radii, bundled fonts
 * Layer 2: M3 ColorScheme (tonal surfaceContainerLowest..Highest) + Semantic tokens
 *          for canopy-dark (default) & overcast-chalk (high-sun light mode)
 * Layer 3: Component tokens (topo, grade bands, poster scrims, borders)
 *
 * Reference: docs/design-system.md & docs/design-plan.md
 */

export type ThemeName = 'canopy-dark' | 'overcast-chalk';

export const primitives = {
  basalt: {
    950: '#0A0A0A', // neutral basalt dark surface
    900: '#141414',
    850: '#1E1E1E',
    800: '#262626',
    700: '#333333',
  },
  signal: {
    500: '#F26A1B', // Cebu safety orange on dark (~6.5:1)
    700: '#A8440C', // high-contrast safety orange on chalk (~4.8:1)
  },
  canopy: {
    900: '#131E17',
    800: '#1C2D22',
    700: '#283F30',
    500: '#466651',
    300: '#7DA188',
  },
  chalk: {
    50: '#ECEBE5',
    100: '#F2F2F0', // headline white
    200: '#C8CAC2',
    400: '#8E968F',
    600: '#5C645E',
  },
  earth: {
    ochre400: '#B8945A', // seasonality & project ring
    ochre700: '#5C492B',
    clay400: '#B56552', // hard grade, rope warning & emergency
    clay700: '#5E3228',
    slate400: '#7C93A3', // multi-pitch & open project
    moss400: '#6F9178', // sent / ticked indicator
  },
  radius: {
    none: 0,
    xs: 2,
    instrument: 3,
    sm: 4,
    pill: 999,
  },
  /** Strict 4dp / 8dp spacing grid. */
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
  },
} as const;

export const fonts = {
  display: 'Inter_800ExtraBold',
  semiBold: 'Inter_600SemiBold',
  medium: 'Inter_500Medium',
  regular: 'Inter_400Regular',
  mono: 'IBMPlexMono_500Medium',
  monoBold: 'IBMPlexMono_600SemiBold',
} as const;

/**
 * Material Design 3 Typography Scale built on bundled offline Inter + IBM Plex Mono.
 */
export const m3Typography = {
  displayLarge: {
    fontFamily: fonts.display,
    fontSize: 48,
    lineHeight: 54,
    letterSpacing: -0.6,
  },
  displayMedium: {
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -0.5,
  },
  displaySmall: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -0.5,
  },
  headlineLarge: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.3,
  },
  headlineMedium: {
    fontFamily: fonts.display,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.2,
  },
  headlineSmall: {
    fontFamily: fonts.semiBold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.1,
  },
  titleLarge: {
    fontFamily: fonts.semiBold,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: 0,
  },
  titleMedium: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.1,
  },
  titleSmall: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.1,
  },
  bodyLarge: {
    fontFamily: fonts.regular,
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.15,
  },
  bodyMedium: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.2,
  },
  bodySmall: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.3,
  },
  labelLarge: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.1,
  },
  labelMedium: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
  },
  labelSmall: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 0.5,
  },
  monoLarge: {
    fontFamily: fonts.monoBold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0,
    fontVariant: ['tabular-nums' as const],
  },
  monoMedium: {
    fontFamily: fonts.mono,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0,
    fontVariant: ['tabular-nums' as const],
  },
  monoSmall: {
    fontFamily: fonts.mono,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
    fontVariant: ['tabular-nums' as const],
  },
} as const;

/** Backwards-compatible role aliases mapped onto the M3 typography system. */
export const typography = {
  displayHero: {
    ...m3Typography.displaySmall,
    fontSize: 36,
    lineHeight: 38,
    letterSpacing: -0.6,
    textTransform: 'uppercase' as const,
  },
  sectionHeader: {
    ...m3Typography.headlineSmall,
    fontFamily: fonts.display,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.2,
  },
  routeTitle: {
    ...m3Typography.titleMedium,
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 22,
    letterSpacing: -0.1,
  },
  bodyEditorial: {
    ...m3Typography.bodyMedium,
    fontSize: 14,
    lineHeight: 22,
    letterSpacing: 0.1,
  },
  microLabel: {
    ...m3Typography.labelSmall,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 0.7,
    textTransform: 'uppercase' as const,
  },
  specMono: {
    ...m3Typography.monoSmall,
  },
  gradeMono: {
    ...m3Typography.monoMedium,
    fontFamily: fonts.monoBold,
    fontSize: 13,
    lineHeight: 16,
  },
} as const;

/**
 * Full Material Design 3 ColorScheme with tonal surface hierarchy and poster scrim tokens.
 */
export interface M3ColorScheme {
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  onTertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  error: string;
  onError: string;
  errorContainer: string;
  onErrorContainer: string;
  background: string;
  onBackground: string;
  surface: string;
  onSurface: string;
  surfaceVariant: string;
  onSurfaceVariant: string;
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  outline: string;
  outlineVariant: string;
  inverseSurface: string;
  inverseOnSurface: string;
  inversePrimary: string;
  scrim: string;
  scrimTop: string;
  scrimBottom: string;
  scrimCard: string;
  onPoster: string;
  onPosterVariant: string;
  posterOutline: string;
  posterOutlineSubtle: string;
  posterSurface: string;
  posterSurfaceActive: string;
  posterBadgeSurface: string;
}

export interface ThemeTokens {
  name: ThemeName;
  isDark: boolean;
  /** Complete Material Design 3 ColorScheme for this theme. */
  m3: M3ColorScheme;
  bg: {
    canvas: string;
    surface: string;
    surfaceRaised: string;
    canopyTint: string;
    interactive: string;
    scrimTop: string;
    scrimBottom: string;
  };
  border: {
    hairline: string;
    strong: string;
  };
  text: {
    primary: string;
    secondary: string;
    muted: string;
  };
  accent: {
    primary: string;
    onPrimary: string;
    season: string;
    multipitch: string;
    alert: string;
    sent: string;
  };
  grade: {
    beginner: string;
    intermediate: string;
    advanced: string;
    elite: string;
    open: string;
  };
  topo: {
    rockFill: string;
    foliageFill: string;
    lineDefault: string;
    lineDimmed: string;
    lineActive: string;
    dotGrid: string;
    regionActiveFill: string;
    regionSelectedFill: string;
    regionStroke: string;
    roadMajor: string;
    roadSecondary: string;
  };
}

const posterOverlayTokens = {
  scrim: 'rgba(10, 10, 10, 0.45)',
  scrimTop: 'rgba(10, 10, 10, 0.42)',
  scrimBottom: 'rgba(10, 10, 10, 0.62)',
  scrimCard: 'rgba(10, 10, 10, 0.56)',
  onPoster: primitives.chalk[100],
  onPosterVariant: primitives.chalk[200],
  posterOutline: 'rgba(242, 242, 240, 0.34)',
  posterOutlineSubtle: 'rgba(242, 242, 240, 0.16)',
  posterSurface: 'rgba(10, 10, 10, 0.55)',
  posterSurfaceActive: 'rgba(242, 242, 240, 0.16)',
  posterBadgeSurface: 'rgba(10, 10, 10, 0.58)',
} as const;

export const canopyDarkColorScheme: M3ColorScheme = {
  primary: primitives.signal[500],
  onPrimary: primitives.basalt[950],
  primaryContainer: '#40200E',
  onPrimaryContainer: '#FFD4B8',
  secondary: primitives.canopy[300],
  onSecondary: '#0B1A10',
  secondaryContainer: primitives.canopy[800],
  onSecondaryContainer: '#CBE0D1',
  tertiary: primitives.earth.ochre400,
  onTertiary: '#1E1609',
  tertiaryContainer: '#362A16',
  onTertiaryContainer: '#F0DCBA',
  error: '#C76D59',
  onError: '#1E0B07',
  errorContainer: '#442019',
  onErrorContainer: '#FAD6CE',
  background: primitives.basalt[950],
  onBackground: primitives.chalk[100],
  surface: primitives.basalt[950],
  onSurface: primitives.chalk[100],
  surfaceVariant: '#1B1D1B',
  onSurfaceVariant: '#9CA39D',
  surfaceContainerLowest: '#060606',
  surfaceContainerLow: primitives.basalt[900],
  surfaceContainer: '#181818',
  surfaceContainerHigh: '#222222',
  surfaceContainerHighest: '#2C2C2C',
  outline: '#5C645E',
  outlineVariant: 'rgba(226, 225, 218, 0.12)',
  inverseSurface: '#E8E6DF',
  inverseOnSurface: '#121614',
  inversePrimary: primitives.signal[700],
  ...posterOverlayTokens,
};

export const overcastChalkColorScheme: M3ColorScheme = {
  primary: primitives.signal[700],
  onPrimary: primitives.chalk[100],
  primaryContainer: '#F7D7C2',
  onPrimaryContainer: '#4A1B03',
  secondary: '#2D593C',
  onSecondary: primitives.chalk[100],
  secondaryContainer: '#D5E3D8',
  onSecondaryContainer: '#122B1B',
  tertiary: '#8C6A32',
  onTertiary: primitives.chalk[100],
  tertiaryContainer: '#EFE2CC',
  onTertiaryContainer: '#38280D',
  error: '#8F3F2D',
  onError: primitives.chalk[100],
  errorContainer: '#F4D5CE',
  onErrorContainer: '#49180E',
  background: '#E8E6DF',
  onBackground: '#121614',
  surface: '#E8E6DF',
  onSurface: '#121614',
  surfaceVariant: '#DDDCD3',
  onSurfaceVariant: '#49524C',
  surfaceContainerLowest: '#F6F4EE',
  surfaceContainerLow: '#F0EEE8',
  surfaceContainer: '#E2E0D8',
  surfaceContainerHigh: '#DAD8CF',
  surfaceContainerHighest: '#D0CEC5',
  outline: '#6D7570',
  outlineVariant: 'rgba(16, 20, 18, 0.14)',
  inverseSurface: '#1C1E1D',
  inverseOnSurface: primitives.chalk[100],
  inversePrimary: primitives.signal[500],
  ...posterOverlayTokens,
};

export const canopyDarkTokens: ThemeTokens = {
  name: 'canopy-dark',
  isDark: true,
  m3: canopyDarkColorScheme,
  bg: {
    canvas: canopyDarkColorScheme.surface,
    surface: canopyDarkColorScheme.surfaceContainerLow,
    surfaceRaised: canopyDarkColorScheme.surfaceContainerHigh,
    canopyTint: canopyDarkColorScheme.secondaryContainer,
    interactive: canopyDarkColorScheme.surfaceContainerHighest,
    scrimTop: canopyDarkColorScheme.scrimTop,
    scrimBottom: canopyDarkColorScheme.scrimBottom,
  },
  border: {
    hairline: canopyDarkColorScheme.outlineVariant,
    strong: 'rgba(226, 225, 218, 0.22)',
  },
  text: {
    primary: canopyDarkColorScheme.onSurface,
    secondary: canopyDarkColorScheme.onSurfaceVariant,
    muted: canopyDarkColorScheme.outline,
  },
  accent: {
    primary: canopyDarkColorScheme.primary,
    onPrimary: canopyDarkColorScheme.onPrimary,
    season: canopyDarkColorScheme.tertiary,
    multipitch: primitives.earth.slate400,
    alert: canopyDarkColorScheme.error,
    sent: canopyDarkColorScheme.secondary,
  },
  grade: {
    beginner: primitives.earth.moss400,
    intermediate: primitives.earth.ochre400,
    advanced: primitives.earth.clay400,
    elite: '#D4CFC5',
    open: primitives.earth.slate400,
  },
  topo: {
    rockFill: canopyDarkColorScheme.surfaceContainerHigh,
    foliageFill: primitives.canopy[900],
    lineDefault: 'rgba(226, 225, 218, 0.48)',
    lineDimmed: 'rgba(226, 225, 218, 0.16)',
    lineActive: canopyDarkColorScheme.primary,
    dotGrid: 'rgba(226, 225, 218, 0.12)',
    regionActiveFill: 'rgba(242, 106, 27, 0.24)',
    regionSelectedFill: 'rgba(242, 106, 27, 0.42)',
    regionStroke: 'rgba(226, 225, 218, 0.18)',
    roadMajor: 'rgba(242, 242, 240, 0.42)',
    roadSecondary: 'rgba(226, 225, 218, 0.24)',
  },
};

export const overcastChalkTokens: ThemeTokens = {
  name: 'overcast-chalk',
  isDark: false,
  m3: overcastChalkColorScheme,
  bg: {
    canvas: overcastChalkColorScheme.surface,
    surface: overcastChalkColorScheme.surfaceContainerLow,
    surfaceRaised: overcastChalkColorScheme.surfaceContainerHigh,
    canopyTint: overcastChalkColorScheme.secondaryContainer,
    interactive: overcastChalkColorScheme.surfaceContainerHighest,
    scrimTop: overcastChalkColorScheme.scrimTop,
    scrimBottom: overcastChalkColorScheme.scrimBottom,
  },
  border: {
    hairline: overcastChalkColorScheme.outlineVariant,
    strong: 'rgba(16, 20, 18, 0.26)',
  },
  text: {
    primary: overcastChalkColorScheme.onSurface,
    secondary: overcastChalkColorScheme.onSurfaceVariant,
    muted: overcastChalkColorScheme.outline,
  },
  accent: {
    primary: overcastChalkColorScheme.primary,
    onPrimary: overcastChalkColorScheme.onPrimary,
    season: overcastChalkColorScheme.tertiary,
    multipitch: '#3F596B',
    alert: overcastChalkColorScheme.error,
    sent: overcastChalkColorScheme.secondary,
  },
  grade: {
    beginner: '#2D593C',
    intermediate: '#8C6A32',
    advanced: '#8F3F2D',
    elite: '#121614',
    open: '#3F596B',
  },
  topo: {
    rockFill: overcastChalkColorScheme.surfaceContainerHigh,
    foliageFill: '#D1DBD2',
    lineDefault: 'rgba(18, 22, 20, 0.55)',
    lineDimmed: 'rgba(18, 22, 20, 0.16)',
    lineActive: overcastChalkColorScheme.primary,
    dotGrid: 'rgba(18, 22, 20, 0.12)',
    regionActiveFill: 'rgba(168, 68, 12, 0.20)',
    regionSelectedFill: 'rgba(168, 68, 12, 0.34)',
    regionStroke: 'rgba(18, 22, 20, 0.20)',
    roadMajor: 'rgba(18, 22, 20, 0.42)',
    roadSecondary: 'rgba(18, 22, 20, 0.24)',
  },
};

export const themes: Record<ThemeName, ThemeTokens> = {
  'canopy-dark': canopyDarkTokens,
  'overcast-chalk': overcastChalkTokens,
};

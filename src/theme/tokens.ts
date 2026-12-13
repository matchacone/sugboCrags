/**
 * SugboCrags Three-Layer Design Token Architecture
 *
 * Layer 1: Primitive palette, spacing, radii, typography
 * Layer 2: Semantic tokens (canopy-dark default & overcast-chalk high-sun mode)
 * Layer 3: Component tokens (topo, grade bands, buttons, borders)
 *
 * Reference: docs/design-system.md & docs/design-plan.md
 */

export type ThemeName = 'canopy-dark' | 'overcast-chalk';

export const primitives = {
  basalt: {
    950: '#0A0A0A', // neutral poster black (no green cast)
    900: '#141414',
    850: '#1E1E1E',
    800: '#262626',
    700: '#333333',
  },
  signal: {
    500: '#F26A1B', // safety orange on black (~6.5:1)
    700: '#A8440C', // darker safety orange on chalk (~4.8:1)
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
    instrument: 3, // 1px outline instrument labels
    sm: 4,
    pill: 999,
  },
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

export const typography = {
  displayHero: {
    fontFamily: fonts.display,
    fontSize: 36,
    lineHeight: 34,
    letterSpacing: -0.7,
    textTransform: 'uppercase' as const,
  },
  sectionHeader: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 24,
    letterSpacing: -0.2,
    textTransform: 'uppercase' as const,
  },
  routeTitle: {
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.1,
  },
  bodyEditorial: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 22,
    letterSpacing: 0,
  },
  microLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.9,
    textTransform: 'uppercase' as const,
  },
  specMono: {
    fontFamily: fonts.mono,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
    fontVariant: ['tabular-nums' as const],
  },
  gradeMono: {
    fontFamily: fonts.monoBold,
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: 0,
    fontVariant: ['tabular-nums' as const],
  },
} as const;

export interface ThemeTokens {
  name: ThemeName;
  isDark: boolean;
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
    regionDimmedFill: string;
    regionStroke: string;
    roadMajor: string;
    roadSecondary: string;
  };
}

export const canopyDarkTokens: ThemeTokens = {
  name: 'canopy-dark',
  isDark: true,
  bg: {
    canvas: primitives.basalt[950],
    surface: primitives.basalt[900],
    surfaceRaised: primitives.basalt[850],
    canopyTint: primitives.canopy[900],
    interactive: primitives.basalt[800],
    scrimTop: 'rgba(10, 10, 10, 0.32)',
    scrimBottom: 'rgba(10, 10, 10, 0.86)',
  },
  border: {
    hairline: 'rgba(226, 225, 218, 0.09)',
    strong: 'rgba(226, 225, 218, 0.20)',
  },
  text: {
    primary: primitives.chalk[100],
    secondary: primitives.chalk[400],
    muted: primitives.chalk[600],
  },
  accent: {
    primary: primitives.signal[500],
    onPrimary: primitives.basalt[950],
    season: primitives.earth.ochre400,
    multipitch: primitives.earth.slate400,
    alert: primitives.earth.clay400,
    sent: primitives.earth.moss400,
  },
  grade: {
    beginner: primitives.earth.moss400,
    intermediate: primitives.earth.ochre400,
    advanced: primitives.earth.clay400,
    elite: '#D4CFC5',
    open: primitives.earth.slate400,
  },
  topo: {
    rockFill: primitives.basalt[850],
    foliageFill: primitives.canopy[900],
    lineDefault: 'rgba(226, 225, 218, 0.48)',
    lineDimmed: 'rgba(226, 225, 218, 0.16)',
    lineActive: primitives.signal[500],
    dotGrid: 'rgba(226, 225, 218, 0.12)',
    regionActiveFill: 'rgba(242, 106, 27, 0.24)',
    regionSelectedFill: 'rgba(242, 106, 27, 0.42)',
    regionDimmedFill: 'rgba(30, 30, 30, 0.45)',
    regionStroke: 'rgba(226, 225, 218, 0.18)',
    roadMajor: 'rgba(242, 242, 240, 0.42)',
    roadSecondary: 'rgba(226, 225, 218, 0.24)',
  },
};

export const overcastChalkTokens: ThemeTokens = {
  name: 'overcast-chalk',
  isDark: false,
  bg: {
    canvas: '#E8E6DF',
    surface: '#F0EEE8',
    surfaceRaised: '#DEDCD3',
    canopyTint: '#DDE3DC',
    interactive: '#D5D4CB',
    scrimTop: 'rgba(10, 10, 10, 0.28)',
    scrimBottom: 'rgba(10, 10, 10, 0.82)',
  },
  border: {
    hairline: 'rgba(16, 20, 18, 0.11)',
    strong: 'rgba(16, 20, 18, 0.26)',
  },
  text: {
    primary: '#121614',
    secondary: '#49524C',
    muted: '#6D7570',
  },
  accent: {
    primary: primitives.signal[700],
    onPrimary: primitives.chalk[100],
    season: '#8C6A32',
    multipitch: '#3F596B',
    alert: '#8F3F2D',
    sent: '#2D593C',
  },
  grade: {
    beginner: '#2D593C',
    intermediate: '#8C6A32',
    advanced: '#8F3F2D',
    elite: '#121614',
    open: '#3F596B',
  },
  topo: {
    rockFill: '#DEDCD3',
    foliageFill: '#D1DBD2',
    lineDefault: 'rgba(18, 22, 20, 0.55)',
    lineDimmed: 'rgba(18, 22, 20, 0.16)',
    lineActive: primitives.signal[700],
    dotGrid: 'rgba(18, 22, 20, 0.12)',
    regionActiveFill: 'rgba(168, 68, 12, 0.20)',
    regionSelectedFill: 'rgba(168, 68, 12, 0.34)',
    regionDimmedFill: 'rgba(222, 220, 211, 0.45)',
    regionStroke: 'rgba(18, 22, 20, 0.20)',
    roadMajor: 'rgba(18, 22, 20, 0.42)',
    roadSecondary: 'rgba(18, 22, 20, 0.24)',
  },
};

export const themes: Record<ThemeName, ThemeTokens> = {
  'canopy-dark': canopyDarkTokens,
  'overcast-chalk': overcastChalkTokens,
};

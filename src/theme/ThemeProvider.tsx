import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import type { GradeSystem } from '../data/schema';
import {
  m3Typography,
  themes,
  type M3ColorScheme,
  type ThemeName,
  type ThemeTokens,
} from './tokens';
import { m3Shape } from './shape';
import { loadGradeSystem, loadThemeName, saveGradeSystem, saveThemeName } from './persist';

export interface ToastPayload {
  id: number;
  message: string;
  undoLabel?: string;
  onUndo?: () => void | Promise<void>;
}

// Slightly longer native coasting than the platform defaults (0.998 iOS, 0.985 Android).
// Leave dragging, interruption and animation timing on the native scroll view.
const glideRate = Platform.select<number | 'normal'>({ ios: 0.9983, android: 0.989, default: 'normal' });

function useScrollRate() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let pending = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      pending = false;
      setReduced(enabled);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (pending) setReduced(enabled);
    }).catch(() => {
      // Keep system momentum when the OS cannot report the preference.
    });
    return () => {
      pending = false;
      subscription.remove();
    };
  }, []);
  return reduced ? 'normal' as const : glideRate;
}

interface ThemeContextValue {
  scrollRate: number | 'normal';
  themeName: ThemeName;
  tokens: ThemeTokens;
  /** Material Design 3 ColorScheme (equivalent to MaterialTheme.colorScheme). */
  colorScheme: M3ColorScheme;
  /** Material Design 3 Typography scale (equivalent to MaterialTheme.typography). */
  m3Type: typeof m3Typography;
  /** Material Design 3 Shape scale (equivalent to MaterialTheme.shapes). */
  shapes: typeof m3Shape;
  setThemeName: (name: ThemeName) => void;
  toggleTheme: () => void;
  gradeSystem: GradeSystem;
  setGradeSystem: (system: GradeSystem) => void;
  toast: ToastPayload | null;
  showToast: (payload: Omit<ToastPayload, 'id'>, durationMs?: number) => void;
  dismissToast: () => void;
  /** Keep status bar icons light over dark poster photography; returns an idempotent release fn. */
  retainLightStatusBar: () => () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeName, setThemeNameState] = useState<ThemeName>(loadThemeName);
  const [gradeSystem, setGradeSystemState] = useState<GradeSystem>(loadGradeSystem);
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const [lightStatusBarCount, setLightStatusBarCount] = useState(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastCounterRef = useRef(0);

  const tokens = themes[themeName];
  const scrollRate = useScrollRate();

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(tokens.bg.canvas).catch(() => {
      // Safe no-op in Jest or unsupported environments
    });
  }, [tokens.bg.canvas]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Persist theme and grade system so they survive restarts.
  useEffect(() => saveThemeName(themeName), [themeName]);
  useEffect(() => saveGradeSystem(gradeSystem), [gradeSystem]);

  const setThemeName = useCallback((name: ThemeName) => {
    setThemeNameState(name);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeNameState((prev) =>
      prev === 'canopy-dark' ? 'overcast-chalk' : 'canopy-dark',
    );
  }, []);

  const setGradeSystem = useCallback((system: GradeSystem) => {
    setGradeSystemState(system);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (payload: Omit<ToastPayload, 'id'>, durationMs = 4500) => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      toastCounterRef.current += 1;
      setToast({ ...payload, id: toastCounterRef.current });
      toastTimerRef.current = setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, durationMs);
    },
    [],
  );

  const retainLightStatusBar = useCallback(() => {
    setLightStatusBarCount((c) => c + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      setLightStatusBarCount((c) => Math.max(0, c - 1));
    };
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      themeName,
      scrollRate,
      tokens,
      colorScheme: tokens.m3,
      m3Type: m3Typography,
      shapes: m3Shape,
      setThemeName,
      toggleTheme,
      gradeSystem,
      setGradeSystem,
      toast,
      showToast,
      dismissToast,
      retainLightStatusBar,
    }),
    [
      themeName,
      scrollRate,
      tokens,
      setThemeName,
      toggleTheme,
      gradeSystem,
      setGradeSystem,
      toast,
      showToast,
      dismissToast,
      retainLightStatusBar,
    ],
  );

  return (
    <ThemeContext.Provider value={value}>
      <StatusBar style={tokens.isDark || lightStatusBarCount > 0 ? 'light' : 'dark'} />
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}

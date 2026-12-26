import mockReact from 'react';
import { View as mockView } from 'react-native';

/**
 * Shared native-module mocks for component tests. Import this file first.
 */
export const mockRouter = {
  push: jest.fn(),
  navigate: jest.fn(),
  setParams: jest.fn(),
  canGoBack: jest.fn(() => true),
  back: jest.fn(),
  dismiss: jest.fn(),
  replace: jest.fn(),
};
export const mockSearchParams: { current: Record<string, string> } = { current: {} };

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useNavigation: () => ({ setOptions: jest.fn() }),
  useLocalSearchParams: () => mockSearchParams.current,
  useFocusEffect: (effect: () => void | (() => void)) => mockReact.useEffect(effect, [effect]),
}));

jest.mock('expo-status-bar', () => ({ StatusBar: () => null, setStatusBarStyle: jest.fn() }));

jest.mock('expo-system-ui', () => ({
  setBackgroundColorAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success' },
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => ({}) }));

jest.mock('expo-linking', () => ({ openURL: jest.fn(() => Promise.resolve(true)) }));

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));

jest.mock('../../src/lib/backup', () => ({
  exportBackup: jest.fn(() => Promise.resolve({ ticks: 0, entries: 0 })),
  pickBackup: jest.fn(() => Promise.resolve({ kind: 'canceled' })),
}));

jest.mock('expo-image', () => ({
  Image: (props: Record<string, unknown>) => mockReact.createElement(mockView, props),
}));

jest.mock('react-native-reanimated', () => {
  const Animated = {
    View: (props: Record<string, unknown>) => mockReact.createElement(mockView, props),
  };
  return {
    __esModule: true,
    default: Animated,
    useSharedValue: (init: number) => {
      const ref = mockReact.useRef<{
        value: number;
        get: () => number;
        set: (v: number | ((prev: number) => number)) => void;
      } | null>(null);
      if (!ref.current) {
        const sv = {
          value: init,
          get: () => sv.value,
          set: (v: number | ((prev: number) => number)) => {
            sv.value = typeof v === 'function' ? v(sv.value) : v;
          },
        };
        ref.current = sv;
      }
      return ref.current;
    },
    useAnimatedStyle: (fn: () => Record<string, unknown>) => fn(),
    withTiming: jest.fn((val: number, _config?: unknown, cb?: (finished?: boolean) => void) => {
      cb?.(true);
      return val;
    }),
    withSpring: (val: number) => val,
    withDelay: (_ms: number, val: number) => val,
    useReducedMotion: jest.fn(() => false),
    ReduceMotion: { Never: 'never' },
    runOnJS: <T extends (...args: never[]) => unknown>(fn: T) => fn,
    Easing: { out: (fn: unknown) => fn, cubic: (t: number) => t, bezier: () => (t: number) => t },
  };
});

jest.mock('react-native-gesture-handler', () => {
  const makeGesture = () => {
    const g: Record<string, unknown> = {};
    for (const m of [
      'minDistance',
      'maxPointers',
      'enabled',
      'numberOfTaps',
      'maxDuration',
      'onStart',
      'onUpdate',
      'onEnd',
      'onFinalize',
    ]) {
      g[m] = () => g;
    }
    return g;
  };
  return {
    GestureHandlerRootView: mockView,
    GestureDetector: ({ children }: { children: unknown }) => children,
    Gesture: {
      Pinch: makeGesture,
      Pan: makeGesture,
      Tap: makeGesture,
      Simultaneous: (...gestures: unknown[]) => gestures,
    },
  };
});

// The first render in a cold Jest cache transforms all of react-native; give it room.
jest.setTimeout(30000);

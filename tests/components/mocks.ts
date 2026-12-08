/**
 * Shared native-module mocks for component tests. Import this file first.
 */
export const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  dismiss: jest.fn(),
  replace: jest.fn(),
};
export const mockSearchParams: { current: Record<string, string> } = { current: {} };

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockSearchParams.current,
}));

jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));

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
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => ({}) }));

jest.mock('expo-linking', () => ({ openURL: jest.fn(() => Promise.resolve(true)) }));

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));

jest.mock('../../src/lib/backup', () => ({
  exportTicks: jest.fn(() => Promise.resolve()),
  pickBackup: jest.fn(() => Promise.resolve({ kind: 'canceled' })),
}));

// The first render in a cold Jest cache transforms all of react-native; give it room.
jest.setTimeout(30000);

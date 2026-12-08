import { loadGradeSystem, loadThemeName, saveGradeSystem, saveThemeName } from '../../src/theme/persist';

// jest.mock is hoisted above the import by babel-jest.
jest.mock('expo-sqlite/kv-store', () => {
  const m = new Map<string, string>();
  return { __esModule: true, default: { getItemSync: (k: string) => m.get(k) ?? null, setItemSync: (k: string, v: string) => void m.set(k, v) } };
});

test('defaults, then remembers valid values', () => {
  expect(loadThemeName()).toBe('canopy-dark');
  expect(loadGradeSystem()).toBe('FR');
  saveThemeName('overcast-chalk');
  saveGradeSystem('YDS');
  expect(loadThemeName()).toBe('overcast-chalk');
  expect(loadGradeSystem()).toBe('YDS');
});

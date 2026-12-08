import Storage from 'expo-sqlite/kv-store';
import type { GradeSystem } from '../data/schema';
import type { ThemeName } from './tokens';

const THEME_KEY = 'pref.theme';
const GRADE_KEY = 'pref.gradeSystem';
const THEMES: ThemeName[] = ['canopy-dark', 'overcast-chalk'];
const GRADES: GradeSystem[] = ['FR', 'YDS', 'UIAA', 'AUS'];

function read<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const v = Storage.getItemSync(key);
    return v && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
  } catch {
    return fallback; // storage unavailable (e.g. tests): use defaults
  }
}

function write(key: string, value: string): void {
  try {
    Storage.setItemSync(key, value);
  } catch {
    // Non-fatal: the setting still applies for this session.
  }
}

export const loadThemeName = (): ThemeName => read(THEME_KEY, THEMES, 'canopy-dark');
export const loadGradeSystem = (): GradeSystem => read(GRADE_KEY, GRADES, 'FR');
export const saveThemeName = (v: ThemeName): void => write(THEME_KEY, v);
export const saveGradeSystem = (v: GradeSystem): void => write(GRADE_KEY, v);

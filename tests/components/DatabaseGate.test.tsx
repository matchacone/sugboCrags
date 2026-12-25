/** A failed upgrade, on a real SQLite database: what the user sees and can do. */
import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import * as Sharing from 'expo-sharing';
import { DatabaseGate } from '../../src/components/recovery/DatabaseGate';
import { parseBackup } from '../../src/lib/backup-format';
import { toJournal } from '../../src/lib/journal-convert';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { legacy } from '../unit/legacyFixtures';
import { nodeDb } from '../unit/nodeDb';
import { dump, oldDatabase } from '../unit/oldSchemas';

let mockSqlite: SQLiteDatabase;
const mockFiles = new Map<string, string>();

jest.mock('expo-sqlite', () => ({ useSQLiteContext: () => mockSqlite }));
jest.mock('expo-system-ui', () => ({ setBackgroundColorAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  File: class {
    uri = 'cache/backup.json';
    exists = false;
    delete() {}
    create() {}
    write(text: string) {
      mockFiles.set(this.uri, text);
    }
  },
}));

const exported = () => JSON.parse(mockFiles.get('cache/backup.json')!);

/** A version 2 database whose upgrade fails: something already has the name of a new table. */
async function blocked(records = legacy, version: 1 | 2 = 2) {
  const d = nodeDb();
  await oldDatabase(d, version, records);
  await d.execAsync('CREATE TABLE project_marks (blocker)');
  mockSqlite = d;
  return d;
}

const gate = () =>
  render(
    <ThemeProvider>
      <DatabaseGate>
        <Text>the app</Text>
      </DatabaseGate>
    </ThemeProvider>,
  );

/** Records every statement that could change the database. */
function watchWrites(d: SQLiteDatabase) {
  return [jest.spyOn(d, 'execAsync'), jest.spyOn(d, 'runAsync'), jest.spyOn(d, 'withTransactionAsync')];
}

beforeEach(() => {
  mockFiles.clear();
  jest.clearAllMocks();
});

it('shows the app once the upgrade has run', async () => {
  const d = nodeDb();
  await oldDatabase(d, 2, legacy);
  mockSqlite = d;
  const view = await gate();
  await waitFor(() => expect(view.getByText('the app')).toBeTruthy());
  expect(view.queryByTestId('recovery')).toBeNull();
});

it('shows recovery instead of the app, leaving the database as it was', async () => {
  const d = await blocked();
  const before = await dump(d);
  const view = await gate();
  await waitFor(() => expect(view.getByTestId('recovery')).toBeTruthy());
  expect(view.queryByText('the app')).toBeNull();
  expect(await dump(d)).toEqual(before);

  // Once the screen is up, nothing more is written by itself or by exporting.
  const writes = watchWrites(d);
  await fireEvent.press(view.getByTestId('recovery-export'));
  await waitFor(() => expect(view.getByTestId('recovery-message')).toBeTruthy());
  for (const write of writes) expect(write).not.toHaveBeenCalled();
  expect(await dump(d)).toEqual(before);
});

it('exports a version 2 backup from the old tables that imports again', async () => {
  await blocked();
  const view = await gate();
  await waitFor(() => expect(view.getByTestId('recovery')).toBeTruthy());
  await fireEvent.press(view.getByTestId('recovery-export'));

  await waitFor(() =>
    expect(view.getByTestId('recovery-message')).toHaveTextContent('Backup ready to share: 10 ticks and 4 log entries.'),
  );
  expect(Sharing.shareAsync).toHaveBeenCalledTimes(1);
  expect(exported().schemaVersion).toBe(2);
  const total = (j: ReturnType<typeof toJournal>) => Object.values(j).flat().length;
  expect(total(parseBackup(JSON.stringify(exported())))).toBe(total(toJournal(legacy)));
});

it('exports from a version 1 database, which has no log entries', async () => {
  await blocked(legacy, 1);
  const view = await gate();
  await waitFor(() => expect(view.getByTestId('recovery')).toBeTruthy());
  await fireEvent.press(view.getByTestId('recovery-export'));
  await waitFor(() => expect(mockFiles.size).toBe(1));
  expect([exported().ticks.length, exported().entries]).toEqual([10, []]);
});

it('still exports a record that would not import, and says so', async () => {
  const bad = { ...legacy.ticks[0]!, id: 'odd', dateIso: 'sometime' };
  await blocked({ ticks: [...legacy.ticks, bad], entries: legacy.entries });
  const view = await gate();
  await waitFor(() => expect(view.getByTestId('recovery')).toBeTruthy());
  await fireEvent.press(view.getByTestId('recovery-export'));

  await waitFor(() => expect(view.getByTestId('recovery-message')).toHaveTextContent(/may not import as it is/));
  expect(exported().ticks.map((t: { id: string }) => t.id)).toContain('odd');
});

it('retries: it says when that fails again, and opens the app when it works', async () => {
  const d = await blocked();
  const view = await gate();
  await waitFor(() => expect(view.getByTestId('recovery')).toBeTruthy());

  await fireEvent.press(view.getByTestId('recovery-retry'));
  await waitFor(() => expect(view.getByTestId('recovery-message')).toHaveTextContent(/did not finish/));

  await d.execAsync('DROP TABLE project_marks');
  await fireEvent.press(view.getByTestId('recovery-retry'));
  await waitFor(() => expect(view.getByText('the app')).toBeTruthy());
});

it('reports an export that fails', async () => {
  await blocked();
  (Sharing.shareAsync as jest.Mock).mockRejectedValueOnce(new Error('no'));
  const view = await gate();
  await waitFor(() => expect(view.getByTestId('recovery')).toBeTruthy());
  await fireEvent.press(view.getByTestId('recovery-export'));
  await waitFor(() => expect(view.getByTestId('recovery-message')).toHaveTextContent(/still on this phone/));
});

/** A version 3 database whose upgrade fails: one of the new columns is already there. */
async function blockedV3() {
  const d = nodeDb();
  await oldDatabase(d, 3, legacy);
  await d.execAsync('ALTER TABLE sessions ADD COLUMN title TEXT');
  mockSqlite = d;
  return d;
}

it('exports the version 3 journal, not the out-of-date old tables', async () => {
  const d = await blockedV3();
  // Logged after the version 3 upgrade, so it is only in the journal.
  await d.execAsync(`INSERT INTO sessions (id, crag_id, crag_name, region, date_iso, created_at, updated_at)
    VALUES ('new-session', 'cantabaco', 'Cantabaco', 'Central Visayas', '2026-12-01',
      '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z')`);
  const before = await dump(d);
  const view = await gate();
  await waitFor(() => expect(view.getByTestId('recovery')).toBeTruthy());
  await fireEvent.press(view.getByTestId('recovery-export'));

  await waitFor(() => expect(view.getByTestId('recovery-message')).toHaveTextContent(/^Backup ready to share/));
  expect(exported().schemaVersion).toBe(3);
  const restored = parseBackup(JSON.stringify(exported()));
  expect(restored.sessions.map((s) => s.id)).toContain('new-session');
  expect(Object.values(restored).flat()).toHaveLength(Object.values(toJournal(legacy)).flat().length + 1);
  expect(await dump(d)).toEqual(before);
});

it('still exports a version 3 record that would not import, and says so', async () => {
  const d = await blockedV3();
  await d.execAsync("UPDATE sessions SET date_iso = 'sometime'");
  const view = await gate();
  await waitFor(() => expect(view.getByTestId('recovery')).toBeTruthy());
  await fireEvent.press(view.getByTestId('recovery-export'));

  await waitFor(() => expect(view.getByTestId('recovery-message')).toHaveTextContent(/may not import as it is/));
  expect(exported().sessions[0].dateIso).toBe('sometime');
});

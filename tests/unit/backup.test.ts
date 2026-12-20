import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { exportBackup, pickBackup } from '../../src/lib/backup';
import { toJournal } from '../../src/lib/journal-convert';
import { createLogEntry } from '../../src/lib/log-entries';
import { todayIso } from '../../src/lib/ticks';
import type { TickEntry } from '../../src/data/schema';

const mockFiles = new Map<string, string>();

jest.mock('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  File: class {
    uri: string;
    constructor(...parts: string[]) {
      this.uri = parts.join('/');
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    delete() {
      mockFiles.delete(this.uri);
    }
    create() {
      mockFiles.set(this.uri, '');
    }
    write(text: string) {
      mockFiles.set(this.uri, text);
    }
    async text() {
      const text = mockFiles.get(this.uri);
      if (text === undefined) throw new Error('ENOENT: native read error');
      return text;
    }
  },
}));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn() }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const choose = (uri: string) =>
  (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValueOnce({ canceled: false, assets: [{ uri }] });

const ticks: TickEntry[] = [
  {
    id: 'a', routeId: 'cantabaco-area-2-kalipay', style: 'redpoint', dateIso: '2026-12-09', pitchLabel: 'P2', stars: 3,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  },
];

const entries = [createLogEntry({ kind: 'climb', cragId: 'poog', dateIso: '2026-12-09', routeName: 'x' })];

const journal = (some = ticks, more = entries) => toJournal({ ticks: some, entries: more });
/** A version 3 file lists records by ID. */
const byId = (j: ReturnType<typeof journal>) =>
  Object.fromEntries(Object.entries(j).map(([key, list]) => [key, [...list].sort((a, b) => (a.id < b.id ? -1 : 1))]));

beforeEach(() => mockFiles.clear());

test('Export writes a version 4 file that Import accepts, and counts all types', async () => {
  expect(await exportBackup(journal(), 'FR')).toEqual({ ticks: 1, entries: 1, standaloneClimbs: 0, gymSessions: 0 });
  const [uri] = [...mockFiles.keys()];
  expect(uri).toBe(`cache/sugbocrags-backup-${todayIso()}.json`);
  expect(JSON.parse(mockFiles.get(uri!)!)).toMatchObject({ schemaVersion: 4, app: 'SugboCrags', preferredGradeSystem: 'FR', gymSessions: [] });
  choose(uri!);
  expect(await pickBackup()).toEqual({ kind: 'ok', journal: byId(journal()), gymSessions: [] });
});

test('round-trips indoor gym sessions in version 4 backups', async () => {
  const gymSession = {
    id: 'gym-1',
    gymId: 'rock-on-boulder-gym',
    gymName: 'Rock On Boulder Gym',
    city: 'Cebu City',
    region: 'Central Visayas' as const,
    dateIso: '2026-12-18',
    durationMinutes: 90,
    focus: 'projecting' as const,
    disciplines: ['bouldering' as const],
    notes: 'Board climbs',
    visibility: 'followers' as const,
    createdAt: '2026-12-18T10:00:00.000Z',
    updatedAt: '2026-12-18T10:00:00.000Z',
  };
  expect(await exportBackup(journal([], []), 'FR', [gymSession])).toEqual({
    ticks: 0,
    entries: 0,
    standaloneClimbs: 0,
    gymSessions: 1,
  });
  const [uri] = [...mockFiles.keys()];
  choose(uri!);
  expect(await pickBackup()).toEqual({ kind: 'ok', journal: byId(journal([], [])), gymSessions: [gymSession] });
});

test('writes empty arrays when there are no records', async () => {
  await exportBackup(journal([], []), 'FR');
  expect(JSON.parse([...mockFiles.values()][0]!)).toMatchObject({ sessions: [], climbs: [], logs: [], projectMarks: [], gymSessions: [] });
});

test('writes and shares nothing when a record is invalid', async () => {
  (Sharing.shareAsync as jest.Mock).mockClear();
  await expect(exportBackup(journal([{ ...ticks[0]!, dateIso: '2026-99-99' }]), 'FR')).rejects.toThrow('Not exported');
  expect(mockFiles.size).toBe(0);
  expect(Sharing.shareAsync).not.toHaveBeenCalled();
});

test('does not report success when the share sheet fails to open', async () => {
  (Sharing.shareAsync as jest.Mock).mockRejectedValueOnce(new Error('share failed'));
  await expect(exportBackup(journal(), 'FR')).rejects.toThrow('share failed');
});

test('does not report a backup when the phone cannot share files', async () => {
  (Sharing.isAvailableAsync as jest.Mock).mockResolvedValueOnce(false);
  await expect(exportBackup(journal(), 'FR')).rejects.toThrow('not available');
  expect(mockFiles.size).toBe(0);
});

test('shows our reason for a rejected file and a plain one for a read error', async () => {
  mockFiles.set('newer.json', '{"app":"SugboCrags","schemaVersion":5,"ticks":[],"entries":[]}');
  choose('newer.json');
  expect(await pickBackup()).toEqual({
    kind: 'error',
    message: 'This backup is from a newer app version. Update SugboCrags.',
  });

  choose('missing.json');
  expect(await pickBackup()).toEqual({ kind: 'error', message: 'Could not read that file.' });
});

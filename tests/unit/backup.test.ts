import * as DocumentPicker from 'expo-document-picker';
import { exportTicks, pickBackup } from '../../src/lib/backup';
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
jest.mock('expo-sharing', () => ({ isAvailableAsync: async () => true, shareAsync: jest.fn() }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const choose = (uri: string) =>
  (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValueOnce({ canceled: false, assets: [{ uri }] });

const ticks: TickEntry[] = [
  {
    id: 'a', routeId: 'cantabaco-area-2-kalipay', style: 'redpoint', dateIso: '2026-12-09', pitchLabel: 'P2', stars: 3,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  },
];

beforeEach(() => mockFiles.clear());

test('a file written by Export is accepted by Import', async () => {
  await exportTicks(ticks, 'FR');
  const [uri] = [...mockFiles.keys()];
  expect(JSON.parse(mockFiles.get(uri!)!)).toMatchObject({ schemaVersion: 1, app: 'SugboCrags' });
  expect(JSON.parse(mockFiles.get(uri!)!)).not.toHaveProperty('entries');
  choose(uri!);
  expect(await pickBackup()).toEqual({ kind: 'ok', ticks });
});

test('shows our reason for a rejected file and a plain one for a read error', async () => {
  mockFiles.set('newer.json', '{"app":"SugboCrags","schemaVersion":2,"ticks":[]}');
  choose('newer.json');
  expect(await pickBackup()).toEqual({
    kind: 'error',
    message: 'This backup is from a newer app version. Update SugboCrags.',
  });

  choose('missing.json');
  expect(await pickBackup()).toEqual({ kind: 'error', message: 'Could not read that file.' });
});

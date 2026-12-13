import { mockRouter } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ALL_ROUTES } from '../../src/data';
import { exportBackup, pickBackup } from '../../src/lib/backup';
import { BackupFormatError } from '../../src/lib/backup-format';
import { createLogEntry } from '../../src/lib/log-entries';
import LogbookScreen from '../../app/(tabs)/logbook';
import { Harness, makeSpies, makeTick } from './harness';

const [r1, r2] = ALL_ROUTES.filter((r) => r.cragId === 'cantabaco' && !r.isMultiPitch && r.gradeSortIndex != null);
if (!r1 || !r2) throw new Error('fixture routes missing');
const ticks = [
  makeTick({ id: 'a', routeId: r1.id, style: 'onsight' }),
  makeTick({ id: 'b', routeId: r2.id, style: 'project', dateIso: '2026-12-09' }),
];

const visit = createLogEntry({ kind: 'visit', cragId: 'cantabaco', dateIso: '2026-12-09' });
const only = (ids: typeof ticks, entries = [visit]) => ({ kind: 'ok', records: { ticks: ids, entries } });

describe('Logbook screen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (exportBackup as jest.Mock).mockImplementation(async (r) => ({ ticks: r.ticks.length, entries: r.entries.length }));
  });

  it('shows an empty state with no ticks and does not export nothing', async () => {
    const { getByText, getByTestId, queryByTestId } = await render(
      <Harness>
        <LogbookScreen />
      </Harness>,
    );

    expect(getByText('No ticks yet.')).toBeTruthy();
    expect(getByText('0 SENDS · 0 PROJECTS')).toBeTruthy();
    expect(queryByTestId(/^pyramid-row-/)).toBeNull();

    await fireEvent.press(getByTestId('export'));
    expect(exportBackup).not.toHaveBeenCalled();
    expect(getByText('Nothing to export yet.')).toBeTruthy();
  });

  it('exports when there are log entries but no ticks', async () => {
    const { getByText, getByTestId } = await render(
      <Harness initialEntries={[visit]}>
        <LogbookScreen />
      </Harness>,
    );

    await fireEvent.press(getByTestId('export'));
    expect(exportBackup).toHaveBeenCalledWith({ ticks: [], entries: [visit] }, 'FR');
    expect(getByText('Backup ready to share: 1 log entry.')).toBeTruthy();
  });

  it.each([
    [new BackupFormatError('Not exported: the tick dated 2026-12-09 has invalid stars.'), 'Not exported: the tick dated 2026-12-09 has invalid stars.'],
    [new Error('native'), 'Export failed.'],
  ])('explains why an export failed (%s)', async (error, message) => {
    (exportBackup as jest.Mock).mockRejectedValueOnce(error);
    const { getByText, getByTestId, queryByText } = await render(
      <Harness initialTicks={ticks}>
        <LogbookScreen />
      </Harness>,
    );

    await fireEvent.press(getByTestId('export'));
    expect(getByText(message)).toBeTruthy();
    expect(queryByText(/ready to share/)).toBeNull();
  });

  it('writes no file when the database cannot be read', async () => {
    const spies = makeSpies();
    spies.readBackup.mockImplementation(() => {
      throw new Error('read failed');
    });
    const { getByText, getByTestId } = await render(
      <Harness initialTicks={ticks} spies={spies}>
        <LogbookScreen />
      </Harness>,
    );

    await fireEvent.press(getByTestId('export'));
    expect(exportBackup).not.toHaveBeenCalled();
    expect(getByText('Export failed.')).toBeTruthy();
  });

  it('shows totals, ticks under date headers, pyramid and crag progress; tapping a tick opens its route', async () => {
    const { getByText, getByTestId, getAllByTestId } = await render(
      <Harness initialTicks={ticks}>
        <LogbookScreen />
      </Harness>,
    );

    // The grade keeps its case: 6a is not 6A.
    expect(getByText(`1 SEND · 1 PROJECT · HARDEST ${r1.gradeFr}`)).toBeTruthy();

    // Newest date first, each tick under its own date.
    expect(getAllByTestId(/^(date-|tick-[ab]$)/).map((n) => n.props.testID)).toEqual([
      'date-2026-12-09',
      'tick-b',
      'date-2026-12-01',
      'tick-a',
    ]);
    expect(getByTestId('date-2026-12-01')).toHaveTextContent('1 DEC 2026');
    expect(getByTestId(`pyramid-row-${r1.gradeFr}`)).toBeTruthy();
    expect(getByTestId('progress-cantabaco').props.accessibilityLabel).toMatch(/^Cantabaco, 1 of \d+ sent/);

    await fireEvent.press(getByTestId('tick-a'));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/route/[routeId]', params: { routeId: r1.id } });

    await fireEvent.press(getByTestId('progress-cantabaco'));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/routes', params: { cragId: 'cantabaco' } });
  });

  it('deletes a tick and Undo restores the same tick', async () => {
    const spies = makeSpies();
    const { getByTestId, queryByTestId, getByText } = await render(
      <Harness initialTicks={ticks} spies={spies}>
        <LogbookScreen />
      </Harness>,
    );

    await fireEvent.press(getByTestId('tick-delete-a'));
    expect(spies.removeTick).toHaveBeenCalledWith('a');
    expect(queryByTestId('tick-a')).toBeNull();

    await fireEvent.press(getByText('UNDO'));
    expect(spies.importTicks).toHaveBeenCalledWith([expect.objectContaining({ id: 'a', routeId: r1.id })]);
    expect(getByTestId('tick-a')).toBeTruthy();
  });

  it('counts both record types on export and import', async () => {
    const incoming = [ticks[0]!, makeTick({ id: 'c', routeId: r2.id, style: 'flash' })];
    (pickBackup as jest.Mock).mockResolvedValueOnce(only(incoming));
    const { getByTestId, getByText } = await render(
      <Harness initialTicks={ticks} initialEntries={[visit]}>
        <LogbookScreen />
      </Harness>,
    );

    await fireEvent.press(getByTestId('export'));
    expect(exportBackup).toHaveBeenCalledWith({ ticks, entries: [visit] }, 'FR');
    expect(getByText('Backup ready to share: 2 ticks and 1 log entry.')).toBeTruthy();

    await fireEvent.press(getByTestId('import'));
    expect(getByText('1 tick and 1 log entry added. 1 already here')).toBeTruthy();
    expect(getByTestId('tick-c')).toBeTruthy();
  });

  it('shows the reason when a backup file is rejected', async () => {
    (pickBackup as jest.Mock).mockResolvedValueOnce({ kind: 'error', message: 'Not a SugboCrags backup (schema 1).' });
    const { getByTestId, getByText } = await render(
      <Harness>
        <LogbookScreen />
      </Harness>,
    );

    await fireEvent.press(getByTestId('import'));
    expect(getByText('Not a SugboCrags backup (schema 1).')).toBeTruthy();
  });

  it('says it is safe to retry when saving an import fails', async () => {
    (pickBackup as jest.Mock).mockResolvedValueOnce(only([ticks[0]!], []));
    const spies = makeSpies();
    spies.importBackup.mockImplementation(() => {
      throw new Error('disk full');
    });
    const { getByTestId, getByText, queryByTestId } = await render(
      <Harness spies={spies}>
        <LogbookScreen />
      </Harness>,
    );

    await fireEvent.press(getByTestId('import'));
    expect(getByText('Import failed. You can safely try again.')).toBeTruthy();
    expect(queryByTestId('tick-a')).toBeNull();
  });
});

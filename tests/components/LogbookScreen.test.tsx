import { mockRouter } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ALL_ROUTES } from '../../src/data';
import { exportTicks, pickBackup } from '../../src/lib/backup';
import LogbookScreen from '../../app/(tabs)/logbook';
import { Harness, makeSpies, makeTick } from './harness';

const [r1, r2] = ALL_ROUTES.filter((r) => r.cragId === 'cantabaco' && !r.isMultiPitch && r.gradeSortIndex != null);
if (!r1 || !r2) throw new Error('fixture routes missing');
const ticks = [
  makeTick({ id: 'a', routeId: r1.id, style: 'onsight' }),
  makeTick({ id: 'b', routeId: r2.id, style: 'project', dateIso: '2026-12-09' }),
];

describe('Logbook screen', () => {
  beforeEach(() => jest.clearAllMocks());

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
    expect(exportTicks).not.toHaveBeenCalled();
    expect(getByText('Nothing to export yet.')).toBeTruthy();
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

  it('exports current ticks and reports how many an import added', async () => {
    const incoming = [ticks[0], makeTick({ id: 'c', routeId: r2.id, style: 'flash' })];
    (pickBackup as jest.Mock).mockResolvedValueOnce({ kind: 'ok', ticks: incoming });
    const { getByTestId, getByText } = await render(
      <Harness initialTicks={ticks}>
        <LogbookScreen />
      </Harness>,
    );

    await fireEvent.press(getByTestId('export'));
    expect(exportTicks).toHaveBeenCalledWith(ticks, 'FR');

    await fireEvent.press(getByTestId('import'));
    expect(getByText('1 tick added')).toBeTruthy();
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
    (pickBackup as jest.Mock).mockResolvedValueOnce({ kind: 'ok', ticks: [ticks[0]] });
    const spies = makeSpies();
    spies.importTicks.mockImplementation(() => {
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

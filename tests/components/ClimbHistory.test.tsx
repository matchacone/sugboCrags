/** Climb history and the route sheet. */
import { mockRouter } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ALL_ROUTES } from '../../src/data';
import type { Journal } from '../../src/data/schema';
import { addLine, addVisit, markProject, matchClimb, unmatchClimb, type Command, type NewLine } from '../../src/lib/journal-edit';
import { emptyJournal, upsert, without } from '../../src/lib/journal-merge';
import { MarkForm } from '../../src/components/logbook/MarkForm';
import { ClimbHistory } from '../../src/components/logbook/ClimbHistory';
import { drawsLabel, RouteSheet } from '../../src/components/ticks/RouteSheet';
import { Harness, makeSpies, makeTick } from './harness';

const single = ALL_ROUTES.find((r) => !r.isMultiPitch && r.gradeSortIndex != null)!;
const multi = ALL_ROUTES.find((r) => r.isMultiPitch && (r.pitches?.length ?? 0) >= 2)!;
const roped = ALL_ROUTES.find((r) => r.ropeWarning && r.description)!;
const key = `route:${single.id}`;

const apply = (journal: Journal, command: Command) => {
  const change = command(journal);
  return upsert(without(journal, change.remove), change.put);
};
const log = (journal: Journal, patch: Partial<NewLine>) =>
  apply(journal, addLine({ climb: { kind: 'route', routeId: single.id }, dateIso: '2026-12-01', outcome: 'sent', ...patch }));

/** An attempt, two sends and a project mark. */
function project() {
  let journal = log(emptyJournal(), { outcome: 'attempted', tries: 4, dateIso: '2026-10-01', project: true });
  journal = log(journal, { sendStyle: 'redpoint', tries: 2, dateIso: '2026-11-01' });
  return log(journal, { sendStyle: 'toprope', dateIso: '2026-12-01', notes: 'second lap' });
}

async function history(journal: Journal, climbKey = key) {
  const spies = makeSpies();
  const onClose = jest.fn();
  const view = await render(
    <Harness spies={spies} initialJournal={journal}>
      <ClimbHistory climbKey={climbKey} onClose={onClose} />
    </Harness>,
  );
  return { ...view, spies, onClose, stored: (): Journal => spies.journal.mock.calls.at(-1)?.[0] };
}

beforeEach(() => jest.clearAllMocks());

describe('climb history', () => {
  it('opens the selected mark and changes only its date and notes', async () => {
    const journal = project();
    const mark = journal.projectMarks[0]!;
    mark.stars = 4;
    mark.perceivedGradeFr = '6a';
    const list = await history(journal);
    await fireEvent.press(list.getByTestId('mark-' + mark.id));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/entry/[entryId]', params: { entryId: mark.id, type: 'mark' } });
    await list.unmount();
    const spies = makeSpies();
    const close = jest.fn();
    const view = await render(
      <Harness spies={spies} initialJournal={journal}><MarkForm markId={mark.id} onClose={close} /></Harness>,
    );
    await fireEvent.changeText(view.getByTestId('mark-notes'), '  Left side  ');
    await fireEvent.press(view.getByTestId('sheet-close'));
    await fireEvent.press(view.getByTestId('discard-confirm-keep'));
    await fireEvent.changeText(view.getByTestId('date-input'), '2025-02-30');
    expect(view.getByTestId('date-error')).toBeTruthy();
    expect(view.getByTestId('log-save')).toBeDisabled();
    await fireEvent.changeText(view.getByTestId('date-input'), '2025-02-28');
    await fireEvent.press(view.getByTestId('log-save'));
    expect(close).toHaveBeenCalledTimes(1);
    expect(spies.journal.mock.calls.at(-1)![0]).toEqual({
      ...journal, projectMarks: [{ ...mark, updatedAt: expect.any(String), dateIso: '2025-02-28', notes: 'Left side' }],
    });
  });

  it('closes a stale mark link without creating a record', async () => {
    const close = jest.fn();
    const view = await render(
      <Harness spies={makeSpies()} initialJournal={emptyJournal()}><MarkForm markId="missing" onClose={close} /></Harness>,
    );
    expect(view.getByText('This project mark no longer exists.')).toBeTruthy();
    await fireEvent.press(view.getByTestId('sheet-close'));
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('shows project progress and interleaves marks with sessions by date', async () => {
    let journal = emptyJournal();
    for (const [index, tries] of [4, 5, 3].entries()) {
      const dateIso = ['2026-10-01', '2026-10-03', '2026-10-04'][index]!;
      journal = apply(journal, addVisit({ cragId: single.cragId, dateIso }));
      journal = log(journal, { dateIso, sessionId: journal.sessions.at(-1)!.id, tries,
        outcome: index === 2 ? 'sent' : 'attempted' });
    }
    journal = apply(journal, markProject({ kind: 'route', routeId: single.id }, '2026-10-02'));
    const view = await history(journal);
    expect(view.getByTestId('history-project')).toHaveTextContent('PROJECT COMPLETED · 3 SESSIONS');
    expect(view.getByTestId('history-totals')).toHaveTextContent('1 SEND · TRIES 12 · BEFORE FIRST SEND 11');
    const lines = journal.logs.map((l) => `line-${l.id}`);
    const ids = [lines[0], `mark-${journal.projectMarks[0]!.id}`, lines[1], lines[2]];
    expect(view.getAllByTestId(/^(line|mark)-/).map((row) => row.props.testID).filter((id) => ids.includes(id)))
      .toEqual(ids);
    await fireEvent.press(view.getByTestId(`${lines[2]}-delete`));
    await fireEvent.press(view.getByTestId('confirm-yes'));
    expect(view.getByTestId('history-project')).toHaveTextContent('ACTIVE PROJECT · 2 SESSIONS');
  });

  it('shows every attempt and send, oldest first, with totals', async () => {
    const journal = project();
    const view = await history(journal);

    expect(view.getAllByTestId(/^line-[^-]+(-[^-]+){0,4}$/).map((n) => n.props.testID).filter((id) => !/-(meta|delete)$/.test(id)))
      .toEqual(journal.logs.map((l) => `line-${l.id}`));
    // Four tries, then a send on the second go: five before it.
    expect(view.getByTestId('history-totals')).toHaveTextContent('2 SENDS · TRIES 6+ · BEFORE FIRST SEND 5');
    expect(view.getByTestId(`line-${journal.logs[2]!.id}-meta`)).toHaveTextContent('TOP ROPE');

    await fireEvent.press(view.getByTestId(`line-${journal.logs[1]!.id}`));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/entry/[entryId]', params: { entryId: journal.logs[1]!.id } });
  });

  it('says which lines were logged in a session', async () => {
    const visit = apply(emptyJournal(), addVisit({ cragId: single.cragId, dateIso: '2026-12-01' }));
    let journal = log(visit, { sessionId: visit.sessions[0]!.id });
    journal = log(journal, { dateIso: '2026-11-01' });
    const view = await history(journal);
    expect(view.getByTestId(`line-${journal.logs[0]!.id}-meta`)).toHaveTextContent('IN A SESSION', { exact: false });
    expect(view.getByTestId(`line-${journal.logs[1]!.id}-meta`)).not.toHaveTextContent('IN A SESSION', { exact: false });
  });

  it('deletes the chosen send only, after asking, and Undo restores exactly it', async () => {
    const journal = project();
    const view = await history(journal);
    const chosen = journal.logs[1]!;

    await fireEvent.press(view.getByTestId(`line-${chosen.id}-delete`));
    expect(view.getByText('Delete this send?')).toBeTruthy();
    expect(view.spies.edit).not.toHaveBeenCalled();
    await fireEvent.press(view.getByTestId('confirm-yes'));

    expect(view.stored()).toEqual({ ...journal, logs: [journal.logs[0], journal.logs[2]] });
    await fireEvent.press(view.getByText('UNDO'));
    expect([...view.stored().logs].sort((a, b) => a.id.localeCompare(b.id))).toEqual(
      [...journal.logs].sort((a, b) => a.id.localeCompare(b.id)),
    );
  });

  it('removes a project mark on its own, keeping the lines', async () => {
    const journal = project();
    const view = await history(journal);
    await fireEvent.press(view.getByTestId(`mark-${journal.projectMarks[0]!.id}-delete`));
    await fireEvent.press(view.getByTestId('confirm-yes'));
    expect(view.stored()).toEqual({ ...journal, projectMarks: [] });
    expect(view.getByTestId('history-mark')).toBeTruthy();
  });

  it('offers to remove a climb only once nothing is left on it', async () => {
    const custom = log(emptyJournal(), { climb: { kind: 'custom', cragId: 'poog', name: 'Blue Arete' } });
    const climbKey = `custom:${custom.climbs[0]!.id}`;
    expect((await history(custom, climbKey)).queryByTestId('history-remove-climb')).toBeNull();

    const view = await history({ ...custom, logs: [] }, climbKey);
    await fireEvent.press(view.getByTestId('history-remove-climb'));
    expect(view.stored().climbs).toEqual([]);
    expect(view.onClose).toHaveBeenCalled();
  });

  it('logs another line on the same climb', async () => {
    const view = await history(project());
    await fireEvent.press(view.getByTestId('history-log'));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/entry/new', params: { climbId: `route:${single.id}` } });
  });

  it('keeps a new guidebook project mark independent of a matched custom climb', async () => {
    let journal = apply(
      emptyJournal(),
      addLine({ climb: { kind: 'custom', cragId: single.cragId, name: 'My Line' }, dateIso: '2026-10-01', outcome: 'attempted' }),
    );
    const customId = journal.climbs[0]!.id;
    journal = apply(journal, matchClimb(customId, single.id));

    const view = await history(journal);
    await fireEvent.press(view.getByTestId('history-mark'));

    const afterMark = view.stored();
    const mark = afterMark.projectMarks[0]!;
    expect(mark.climbId).toBe(`route:${single.id}`);
    const afterUnmatch = apply(afterMark, unmatchClimb(customId));
    expect(afterUnmatch.projectMarks[0]!.climbId).toBe(`route:${single.id}`);
  });

  it('waits for matched custom climbs to be unmatched before removing an empty route group', async () => {
    let journal = log(emptyJournal(), { outcome: 'attempted' });
    journal = apply(
      journal,
      addLine({ climb: { kind: 'custom', cragId: single.cragId, name: 'My Line' }, dateIso: '2026-10-01', outcome: 'attempted' }),
    );
    const customId = journal.climbs.find((c) => !c.routeId)!.id;
    journal = apply(journal, matchClimb(customId, single.id));
    journal = { ...journal, logs: [] };

    const view = await history(journal);
    expect(view.queryByTestId('history-remove-climb')).toBeNull();
    expect(view.getByText(/Unmatch custom climbs above before removing it/)).toBeTruthy();
  });
});

describe('route sheet', () => {
  const sheet = (routeId: string, props: Omit<React.ComponentProps<typeof Harness>, 'children'> = {}) => {
    const handlers = { onLog: jest.fn(), onClose: jest.fn(), onOpenHistory: jest.fn(), onOpenLine: jest.fn() };
    return render(
      <Harness {...props}>
        <RouteSheet routeId={routeId} {...handlers} />
      </Harness>,
    ).then((view) => ({ ...view, ...handlers }));
  };

  it('shows the rope warning and your history, and opens it', async () => {
    const view = await sheet(roped.id, { initialTicks: [makeTick({ id: 't1', routeId: roped.id, style: 'flash' })] });
    expect(view.getByText(roped.name)).toBeTruthy();
    expect(view.getByTestId('rope-warning')).toHaveTextContent(roped.ropeWarning ?? '', { exact: false });
    expect(view.getByTestId('line-t1-meta')).toHaveTextContent('FLASH · 1 TRY', { exact: false });

    await fireEvent.press(view.getByTestId('line-t1'));
    expect(view.onOpenLine).toHaveBeenCalledWith('t1');
    await fireEvent.press(view.getByTestId('open-history'));
    expect(view.onOpenHistory).toHaveBeenCalled();
    await fireEvent.press(view.getByTestId('log-ascent'));
    expect(view.onLog).toHaveBeenCalled();
  });

  it('keeps grade case while uppercasing the rest of a line', async () => {
    const view = await sheet(single.id, {
      initialTicks: [makeTick({ id: 't1', routeId: single.id, perceivedGradeFr: '6a+' })],
    });
    expect(view.getByTestId('line-t1-meta')).toHaveTextContent('REDPOINT · FELT 6a+', { exact: false });
  });

  it('lists every pitch and toggles Project', async () => {
    const spies = makeSpies();
    const view = await sheet(multi.id, { spies });
    for (const p of multi.pitches ?? []) expect(view.getAllByText(p.pitchLabel).length).toBeGreaterThan(0);
    const counted = multi.pitches!.find((p) => /^\d+(\+anchor)?$/.test(p.quickdrawsDisplay))!;
    expect(view.getAllByText(drawsLabel(counted.quickdrawsDisplay).toUpperCase()).length).toBeGreaterThan(0);

    await fireEvent.press(view.getByTestId('project-toggle'));
    expect(spies.journal.mock.calls.at(-1)![0].projectMarks).toHaveLength(1);
    expect(view.getByTestId('project-toggle').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(view.getByTestId('project-toggle'));
    expect(spies.journal.mock.calls.at(-1)![0].projectMarks).toEqual([]);
    expect(view.getByTestId('project-toggle').props.accessibilityState.selected).toBe(false);
  });

  it('hides Project once the route is sent', async () => {
    const journal = apply(log(emptyJournal(), {}), markProject({ kind: 'route', routeId: single.id }, '2026-12-01'));
    expect((await sheet(single.id, { initialJournal: journal })).queryByTestId('project-toggle')).toBeNull();
  });
});

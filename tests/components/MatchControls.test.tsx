import { mockRouter } from './mocks';
import { ClimbHistory } from '../../src/components/logbook/ClimbHistory';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ALL_ROUTES } from '../../src/data';
import type { Journal } from '../../src/data/schema';
import { climbList, NO_FILTER } from '../../src/components/logbook/journalView';
import { MatchControls } from '../../src/components/logbook/MatchControls';
import { addLine, addVisit, matchClimb, type Command } from '../../src/lib/journal-edit';
import { emptyJournal, upsert, without } from '../../src/lib/journal-merge';
import { Harness, makeSpies } from './harness';

const route = ALL_ROUTES.find((item) => item.isMultiPitch)!;
const otherCrag = ALL_ROUTES.find((item) => item.cragId !== route.cragId)!;
const routeKey = `route:${route.id}`;
const dateIso = '2026-12-01';

function apply(journal: Journal, command: Command) {
  const change = command(journal);
  return upsert(without(journal, change.remove), change.put);
}

function addCustom(journal: Journal, name: string, sessionId?: string) {
  return apply(journal, addLine({
    climb: { kind: 'custom', cragId: route.cragId, name, gradeText: '6a' },
    dateIso,
    sessionId,
    outcome: 'sent',
    notes: `Notes on ${name}`,
    project: true,
  }));
}

async function controls(initialJournal: Journal, initialKey: string) {
  const spies = makeSpies();
  const onChangeKey = jest.fn();
  function History() {
    const [key, setKey] = React.useState(initialKey);
    return <MatchControls climbKey={key} onChangeKey={(next) => { onChangeKey(next); setKey(next); }} />;
  }
  const view = await render(
    <Harness initialJournal={initialJournal} spies={spies}>
      <History />
    </Harness>,
  );
  return { ...view, spies, onChangeKey, stored: (): Journal => spies.journal.mock.calls.at(-1)?.[0] };
}

it('opens the linked history from the full route list, including results past the first page', async () => {
  const initial = addCustom(emptyJournal(), 'My overhang');
  const custom = initial.climbs[0]!;
  const view = await render(
    <Harness initialJournal={initial}>
      <ClimbHistory climbKey={`custom:${custom.id}`} onClose={jest.fn()} />
    </Harness>,
  );
  await fireEvent.press(view.getByTestId('history-match'));
  const rows = () => view.getAllByTestId(/^route-row-/);
  const before = rows().length;
  await fireEvent.press(view.getByTestId('match-show-more'));
  expect(rows().length).toBeGreaterThan(before);
  const selected = rows()[before]!;
  const routeId = selected.props.testID.slice('route-row-'.length);
  await fireEvent.press(selected);
  await fireEvent.press(view.getByTestId('confirm-match-yes'));
  expect(mockRouter.setParams).toHaveBeenCalledWith({ climb: `route:${routeId}` });
});

it('only offers same-crag routes and confirms the whole-route effect before writing', async () => {
  const initial = addCustom(emptyJournal(), route.name);
  const custom = initial.climbs[0]!;
  const view = await controls(initial, `custom:${custom.id}`);
  expect(view.spies.edit).not.toHaveBeenCalled();

  await fireEvent.press(view.getByTestId('history-match'));
  await fireEvent.changeText(view.getByTestId('match-route-search'), otherCrag.name);
  expect(view.queryByTestId(`route-row-${otherCrag.id}`)).toBeNull();
  await fireEvent.changeText(view.getByTestId('match-route-search'), route.name);
  await fireEvent.press(view.getByTestId(`route-row-${route.id}`));
  expect(view.getByText(`Match to ${route.name}?`)).toBeTruthy();
  expect(view.getByText(/whole-route sends\. That counts as completing the full multi-pitch route\./)).toBeTruthy();
  expect(view.spies.edit).not.toHaveBeenCalled();

  await fireEvent.press(view.getByTestId('confirm-match-keep'));
  expect(view.spies.edit).not.toHaveBeenCalled();
  await fireEvent.changeText(view.getByTestId('match-route-search'), route.name);
  await fireEvent.press(view.getByTestId(`route-row-${route.id}`));
  await fireEvent.press(view.getByTestId('confirm-match-yes'));

  expect(view.onChangeKey).toHaveBeenCalledWith(routeKey);
  expect(view.stored().climbs[0]).toMatchObject({ id: custom.id, routeId: route.id, matchedAt: expect.any(String) });
  expect(view.stored().logs).toEqual(initial.logs);
});

it('unmatches only the selected custom record from grouped history and preserves its log and session', async () => {
  let journal = apply(emptyJournal(), addVisit({ cragId: route.cragId, dateIso }));
  journal = addCustom(journal, 'First custom climb', journal.sessions[0]!.id);
  const first = journal.climbs[0]!;
  journal = addCustom(journal, 'Second custom climb');
  const second = journal.climbs[1]!;
  journal = apply(journal, addLine({ climb: { kind: 'route', routeId: route.id }, dateIso, outcome: 'attempted' }));
  const direct = journal.climbs[2]!;
  journal = apply(apply(journal, matchClimb(first.id, route.id)), matchClimb(second.id, route.id));

  expect(climbList(journal, { ...NO_FILTER, query: 'First custom climb' }).map((c) => c.key)).toEqual([routeKey]);
  const view = await controls(journal, routeKey);
  expect(view.getByTestId(`history-unmatch-${first.id}`)).toBeTruthy();
  expect(view.getByTestId(`history-unmatch-${second.id}`)).toBeTruthy();
  expect(view.queryByTestId(`history-unmatch-${direct.id}`)).toBeNull();

  await fireEvent.press(view.getByTestId(`history-unmatch-${first.id}`));
  expect(view.getByText('Unmatch First custom climb?')).toBeTruthy();
  await fireEvent.press(view.getByTestId('confirm-unmatch-keep'));
  expect(view.spies.edit).not.toHaveBeenCalled();
  await fireEvent.press(view.getByTestId(`history-unmatch-${first.id}`));
  await fireEvent.press(view.getByTestId('confirm-unmatch-yes'));

  expect(view.onChangeKey).toHaveBeenCalledWith(`custom:${first.id}`);
  const restored = view.stored().climbs.find((climb) => climb.id === first.id)!;
  expect(restored).toEqual({ ...first, updatedAt: restored.updatedAt });
  expect(view.stored().climbs.filter((climb) => climb.routeId === route.id)).toEqual(
    journal.climbs.filter((climb) => climb.id !== first.id),
  );
  expect(view.stored()).toMatchObject({ logs: journal.logs, sessions: journal.sessions, projectMarks: journal.projectMarks });
});

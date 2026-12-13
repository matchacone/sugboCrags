/** The session workflows: the session screen, adding to it, "Same outing?" and moving lines. */
import { mockRouter } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ALL_ROUTES, CRAG_DIRECTORY } from '../../src/data';
import type { Journal } from '../../src/data/schema';
import { addLine, addVisit, type Command, type NewLine } from '../../src/lib/journal-edit';
import { emptyJournal, upsert, without } from '../../src/lib/journal-merge';
import { todayIso } from '../../src/lib/ticks';
import { ClimbForm, type ClimbFormProps } from '../../src/components/logbook/ClimbForm';
import { clearDraft } from '../../src/components/logbook/formState';
import { MyLogView } from '../../src/components/logbook/MyLogView';
import { NO_FILTER, type LogFilter } from '../../src/components/logbook/journalView';
import { VisitForm } from '../../src/components/logbook/VisitForm';
import { shiftIso } from '../../src/components/ticks/dates';
import { Harness, makeSpies } from './harness';

const [r1, r2] = ALL_ROUTES.filter((r) => r.cragId === 'cantabaco' && !r.isMultiPitch) as [
  (typeof ALL_ROUTES)[number],
  (typeof ALL_ROUTES)[number],
];
const elsewhere = ALL_ROUTES.find((r) => r.cragId !== 'cantabaco')!;
const noRoutes = CRAG_DIRECTORY.find((c) => !ALL_ROUTES.some((r) => r.cragId === c.id))!;
const today = todayIso();

const apply = (journal: Journal, command: Command) => {
  const change = command(journal);
  return upsert(without(journal, change.remove), change.put);
};
const visited = (cragId = 'cantabaco', dateIso = today, journal = emptyJournal()) =>
  apply(journal, addVisit({ cragId, dateIso }));
const log = (journal: Journal, patch: Partial<NewLine> = {}) =>
  apply(journal, addLine({ climb: { kind: 'route', routeId: r1.id }, dateIso: today, outcome: 'sent', ...patch }));
/** A session with a send and an attempt, and its ID. */
function outing() {
  const visit = visited();
  const sessionId = visit.sessions[0]!.id;
  let journal = log(visit, { sessionId, sendStyle: 'redpoint' });
  journal = log(journal, { sessionId, climb: { kind: 'route', routeId: r2.id }, outcome: 'attempted' });
  return { journal, sessionId };
}

type View = Awaited<ReturnType<typeof render>>;

async function mount(element: React.ReactElement, journal: Journal = emptyJournal()) {
  const spies = makeSpies();
  const view = await render(
    <Harness spies={spies} initialJournal={journal}>
      {element}
    </Harness>,
  );
  const stored = (): Journal => spies.journal.mock.calls.at(-1)?.[0] ?? journal;
  return { ...view, spies, stored };
}
async function openSession(journal?: Journal, sessionId?: string) {
  const onClose = jest.fn();
  return { ...(await mount(<VisitForm sessionId={sessionId} onClose={onClose} />, journal)), onClose };
}
async function openClimbForm(journal: Journal, props: Partial<ClimbFormProps> = {}) {
  const onClose = jest.fn();
  return { ...(await mount(<ClimbForm onClose={onClose} {...props} />, journal)), onClose };
}
const press = (view: View, testID: string) => fireEvent.press(view.getByTestId(testID));
const type = (view: View, testID: string, text: string) => fireEvent.changeText(view.getByTestId(testID), text);
const chooseCrag = async (view: View, id: string) => {
  await press(view, 'crag-field');
  await press(view, `pick-${id}`);
};

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of ['visit:new', 'new:', `route:${r1.id}`]) clearDraft(key);
});

describe('a new session', () => {
  it('saves and stays open to take climbs', async () => {
    const view = await openSession();
    await press(view, 'save-add');
    expect(view.getByTestId('crag-error')).toBeTruthy();
    await chooseCrag(view, 'cantabaco');
    await type(view, 'visit-notes', 'dry rock');
    await press(view, 'save-add');

    const [session] = view.stored().sessions;
    expect(session).toMatchObject({ cragId: 'cantabaco', dateIso: today, notes: 'dry rock' });
    expect(view.onClose).not.toHaveBeenCalled();
    expect(view.getByText('No climbs yet: this counts as a visit.')).toBeTruthy();
    await press(view, 'session-add-climb');
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/entry/new', params: { sessionId: session!.id } });
  });

  it('saves as a visit with no climbs and closes', async () => {
    const view = await openSession();
    await chooseCrag(view, 'poog');
    await press(view, 'log-save');
    expect([view.stored().sessions.length, view.stored().climbs.length]).toEqual([1, 0]);
    expect(view.onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps two sessions of one crag and day apart, and says there is one already', async () => {
    const view = await openSession(visited());
    await chooseCrag(view, 'cantabaco');
    expect(view.getByTestId('same-day-note')).toBeTruthy();
    await press(view, 'log-save');
    expect(view.stored().sessions).toHaveLength(2);
  });
});

describe('the session screen', () => {
  it('lists every line, opens one, and takes another climb', async () => {
    const { journal, sessionId } = outing();
    const view = await openSession(journal, sessionId);
    const [sent, tried] = journal.logs;
    expect(view.getByTestId(`line-${sent!.id}-meta`)).toHaveTextContent('REDPOINT', { exact: false });
    expect(view.getByTestId(`line-${tried!.id}-meta`)).toHaveTextContent('ATTEMPTED', { exact: false });
    expect(view.getByTestId('crag-fixed')).toBeTruthy();

    await press(view, `line-${tried!.id}`);
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/entry/[entryId]', params: { entryId: tried!.id } });
    expect(view.getByTestId('session-add-climb')).toBeTruthy();
  });

  it('removes a line from the session, keeping it in the log, and Undo puts it back', async () => {
    const { journal, sessionId } = outing();
    const view = await openSession(journal, sessionId);
    const sent = journal.logs[0]!;
    await press(view, `line-${sent.id}-delete`);

    const after = view.stored();
    expect(after.logs).toHaveLength(2);
    expect(after.logs.find((l) => l.id === sent.id)).toMatchObject({ dateIso: today, sendStyle: 'redpoint' });
    expect(after.logs.find((l) => l.id === sent.id)).not.toHaveProperty('sessionId');
    expect(after.climbs).toEqual(journal.climbs);
    expect(view.queryByTestId(`line-${sent.id}`)).toBeNull();

    await fireEvent.press(view.getByText('UNDO'));
    expect(view.stored().logs.find((l) => l.id === sent.id)).toEqual(sent);
  });

  it('saves edited notes and stays, ignoring a change of spaces only', async () => {
    const { journal, sessionId } = outing();
    const view = await openSession(journal, sessionId);
    await type(view, 'visit-notes', 'windy');
    expect(view.queryByTestId('session-add-climb')).toBeNull();
    await press(view, 'log-save');
    expect(view.stored().sessions[0]).toMatchObject({ notes: 'windy' });
    expect(view.stored().logs).toEqual(journal.logs);
    expect(view.onClose).not.toHaveBeenCalled();

    await type(view, 'visit-notes', 'windy  ');
    await press(view, 'log-save');
    expect(view.getByTestId('visit-notes').props.value).toBe('windy');
    expect(view.getByTestId('session-add-climb')).toBeTruthy();
  });

  it('asks before a new date moves the lines, and moves only this session', async () => {
    const start = outing();
    const journal = log(start.journal, { dateIso: today }); // a quick log, outside the session
    const view = await openSession(journal, start.sessionId);
    await press(view, 'date-prev');
    await press(view, 'log-save');
    expect(view.getByTestId('move-confirm')).toBeTruthy();
    expect(view.spies.edit).not.toHaveBeenCalled();
    await press(view, 'move-confirm-yes');

    expect(view.stored().sessions[0]!.dateIso).toBe(shiftIso(today, -1));
    expect(view.stored().logs).toEqual(journal.logs);
  });
});

describe('deleting a session', () => {
  it('asks first, keeps every entry and climb, and Undo restores both', async () => {
    const start = outing();
    const view = await openSession(start.journal, start.sessionId);
    await press(view, 'entry-delete');
    expect(view.getByText(/Its 2 entries stay in your log/)).toBeTruthy();
    await press(view, 'confirm-keep');
    expect(view.spies.edit).not.toHaveBeenCalled();

    await press(view, 'entry-delete');
    await press(view, 'confirm-yes');
    const after = view.stored();
    expect(after.sessions).toEqual([]);
    expect(after.climbs).toEqual(start.journal.climbs);
    expect(after.logs).toHaveLength(2);
    for (const line of after.logs) {
      expect(line).toMatchObject({ dateIso: today });
      expect(line).not.toHaveProperty('sessionId');
    }
    expect(view.onClose).toHaveBeenCalledTimes(1);

    await fireEvent.press(view.getByText('UNDO'));
    expect(view.stored()).toEqual(start.journal);
  });

  it('keeps the screen and everything on it when deleting fails', async () => {
    const start = outing();
    const view = await openSession(start.journal, start.sessionId);
    view.spies.edit.mockImplementationOnce(() => {
      throw new Error('disk full');
    });
    await press(view, 'entry-delete');
    await press(view, 'confirm-yes');
    expect(view.getByTestId('entry-failure')).toBeTruthy();
    expect(view.onClose).not.toHaveBeenCalled();
    expect(view.stored()).toEqual(start.journal);
  });
});

describe('adding a climb from a session', () => {
  it('offers only that crag, fixes the date and asks nothing about the outing', async () => {
    const start = outing();
    const view = await openClimbForm(start.journal, { sessionId: start.sessionId });
    expect(view.getByTestId('session-date')).toBeTruthy();
    expect(view.queryByTestId('date-prev')).toBeNull();
    expect(view.queryByTestId('outing-separate')).toBeNull();
    expect(view.getByTestId('result-sent').props.accessibilityState.selected).toBe(false);

    await press(view, 'climb-field');
    expect(view.queryByTestId(`pick-route-${elsewhere.id}`)).toBeNull();
    await press(view, `pick-route-${r1.id}`);
    await press(view, 'result-attempted');
    await press(view, 'log-save');

    const added = view.stored().logs.at(-1)!;
    expect(added).toMatchObject({ sessionId: start.sessionId, outcome: 'attempted' });
    expect(added).not.toHaveProperty('dateIso');
    expect(added).not.toHaveProperty('tries');
    expect(view.stored().climbs).toHaveLength(2); // the route's climb is reused
    expect(view.onClose).toHaveBeenCalledTimes(1);

    await fireEvent.press(view.getByText('UNDO'));
    expect(view.stored()).toEqual(start.journal);
  });

  it('fixes a custom climb to the session’s crag, even one with no guidebook routes', async () => {
    const journal = visited(noRoutes.id);
    const view = await openClimbForm(journal, { sessionId: journal.sessions[0]!.id });
    await press(view, 'climb-field');
    expect(view.getByText('This crag has no guidebook routes yet. Add it as your own climb.')).toBeTruthy();
    await type(view, 'climb-search', 'Blue Arete');
    await press(view, 'pick-custom');
    expect(view.getByTestId('crag-fixed')).toBeTruthy();
    await press(view, 'result-sent');
    await press(view, 'log-save');
    expect(view.stored().climbs[0]).toMatchObject({ cragId: noRoutes.id, name: 'Blue Arete' });
  });

  it('says so when the session is gone', async () => {
    const view = await openClimbForm(emptyJournal(), { sessionId: 'gone' });
    expect(view.getByText('This session no longer exists.')).toBeTruthy();
  });
});

describe('“Same outing?” when logging', () => {
  async function ask() {
    const journal = visited(r1.cragId);
    const view = await openClimbForm(journal, { routeId: r1.id });
    return { view, sessionId: journal.sessions[0]!.id, journal };
  }

  it('preselects none of the three choices and will not save without one', async () => {
    const { view, sessionId } = await ask();
    for (const id of [`outing-${sessionId}`, 'outing-new', 'outing-separate']) {
      expect(view.getByTestId(id).props.accessibilityState.selected).toBe(false);
    }
    await press(view, 'log-save');
    expect(view.spies.edit).not.toHaveBeenCalled();
  });

  it('adds to that session', async () => {
    const { view, sessionId } = await ask();
    await press(view, `outing-${sessionId}`);
    await press(view, 'log-save');
    expect(view.stored().logs[0]).toMatchObject({ sessionId });
    expect(view.stored().sessions).toHaveLength(1);
  });

  it('starts a new session, which Undo removes again', async () => {
    const { view, sessionId, journal } = await ask();
    await press(view, 'outing-new');
    await press(view, 'log-save');
    const { sessions, logs } = view.stored();
    expect(sessions).toHaveLength(2);
    expect(sessions[1]).toMatchObject({ cragId: r1.cragId, dateIso: today });
    expect(logs[0]!.sessionId).toBe(sessions[1]!.id);
    expect(logs[0]!.sessionId).not.toBe(sessionId);

    await fireEvent.press(view.getByText('UNDO'));
    expect(view.stored()).toEqual(journal);
  });

  it('keeps the line separate', async () => {
    const { view } = await ask();
    await press(view, 'outing-separate');
    await press(view, 'log-save');
    expect(view.stored().logs[0]).toMatchObject({ dateIso: today });
    expect(view.stored().logs[0]).not.toHaveProperty('sessionId');
    expect(view.stored().sessions).toHaveLength(1);
  });
});

describe('editing which session a line is in', () => {
  it('moves a standalone line into a session of the same crag and day, and out again', async () => {
    const journal = log(visited(), {});
    const [line] = journal.logs;
    const sessionId = journal.sessions[0]!.id;

    const view = await openClimbForm(journal, { logId: line!.id });
    expect(view.getByTestId('session-none').props.accessibilityState.selected).toBe(true);
    await press(view, `session-${sessionId}`);
    await press(view, 'log-save');
    const joined = view.stored();
    expect(joined.logs[0]).toMatchObject({ sessionId });
    expect(joined.logs[0]).not.toHaveProperty('dateIso');

    const back = await openClimbForm(joined, { logId: line!.id });
    await press(back, 'session-none');
    await press(back, 'log-save');
    expect(back.stored().logs[0]).toMatchObject({ dateIso: today });
    expect(back.stored().logs[0]).not.toHaveProperty('sessionId');
  });

  it('leaves the session alone on an unrelated edit, and offers none for another day', async () => {
    const start = outing();
    const view = await openClimbForm(start.journal, { logId: start.journal.logs[0]!.id });
    await type(view, 'log-notes', 'heel hook');
    await press(view, 'log-save');
    expect(view.stored().logs[0]).toMatchObject({ sessionId: start.sessionId, notes: 'heel hook' });

    const loose = log(visited('cantabaco', shiftIso(today, -1)), {});
    const other = await openClimbForm(loose, { logId: loose.logs[0]!.id });
    expect(other.queryByTestId('session-none')).toBeNull();
  });
});

describe('My log', () => {
  function Screen() {
    const [filter, setFilter] = React.useState<LogFilter>(NO_FILTER);
    return (
      <MyLogView header={<></>} footer={<></>} view="activity" onViewChange={() => {}} filter={filter} onFilterChange={setFilter} />
    );
  }

  it('shows a session once, with its lines under it, beside quick logs and empty visits', async () => {
    const start = outing();
    let journal = visited('poog', today, start.journal);
    journal = log(journal, { dateIso: shiftIso(today, -1) });
    const view = await mount(<Screen />, journal);
    const empty = journal.sessions[1]!.id;

    expect(view.getByTestId(`session-${start.sessionId}-meta`)).toHaveTextContent('SESSION · 2 CLIMBS');
    expect(view.getByTestId(`visit-${empty}`)).toBeTruthy();
    expect(view.queryByTestId(`visit-${start.sessionId}`)).toBeNull();
    expect(view.getAllByTestId(/^line-[^-]*(-[^-]*)*$/).filter((n) => !String(n.props.testID).endsWith('-meta'))).toHaveLength(3);

    await press(view, 'filter-visits');
    expect(view.getByTestId(`session-${start.sessionId}`)).toBeTruthy();
    expect(view.getByTestId(`visit-${empty}`)).toBeTruthy();
    expect(view.queryByTestId(`line-${journal.logs[2]!.id}`)).toBeNull(); // the quick log
    await press(view, 'add-visit');
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/entry/new', params: { kind: 'visit' } });
  });
});

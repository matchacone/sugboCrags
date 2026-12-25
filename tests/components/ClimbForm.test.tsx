import './mocks';
import React from 'react';
import { BackHandler, Keyboard, ScrollView } from 'react-native';
import { act, fireEvent, render, within } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { ALL_ROUTES } from '../../src/data';
import type { Journal } from '../../src/data/schema';
import { toJournal } from '../../src/lib/journal-convert';
import { addLine, addVisit, matchClimb, unmatchClimb, type NewLine } from '../../src/lib/journal-edit';
import { emptyJournal, upsert } from '../../src/lib/journal-merge';
import { todayIso } from '../../src/lib/ticks';
import { ClimbForm, type ClimbFormProps } from '../../src/components/logbook/ClimbForm';
import { clearDraft } from '../../src/components/logbook/formState';
import { VisitForm } from '../../src/components/logbook/VisitForm';
import { SHEET_HEADER_HEIGHT } from '../../src/components/ui/SheetHeader';
import { shiftIso } from '../../src/components/ticks/dates';
import { Harness, makeSpies, type StoreSpies } from './harness';

const single = ALL_ROUTES.find((r) => !r.isMultiPitch && r.gradeSortIndex != null)!;
const multi = ALL_ROUTES.find((r) => r.isMultiPitch && (r.pitches?.length ?? 0) >= 2)!;
const today = todayIso();

const apply = (journal: Journal, command: ReturnType<typeof addLine>) => upsert(journal, command(journal).put);
const logged = (patch: Partial<NewLine> = {}, journal = emptyJournal()) =>
  apply(journal, addLine({ climb: { kind: 'route', routeId: single.id }, dateIso: today, outcome: 'sent', ...patch }));

type View = Awaited<ReturnType<typeof render>>;

async function open(props: Partial<ClimbFormProps> = {}, journal?: Journal, spies: StoreSpies = makeSpies()) {
  const onClose = jest.fn();
  const view = await render(
    <Harness spies={spies} initialJournal={journal}>
      <ClimbForm onClose={onClose} {...props} />
    </Harness>,
  );
  const stored = (): Journal => spies.journal.mock.calls.at(-1)?.[0] ?? journal ?? emptyJournal();
  return { ...view, spies, onClose, stored };
}

const press = (view: View, testID: string) => fireEvent.press(view.getByTestId(testID));
const type = (view: View, testID: string, text: string) => fireEvent.changeText(view.getByTestId(testID), text);
const save = (view: View) => press(view, 'log-save');

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of ['new:', `route:${single.id}`, `route:${multi.id}`, 'visit:new']) clearDraft(key);
});

describe('logging from a route sheet', () => {
  it('saves a redpoint dated today by default, and Undo removes only that line', async () => {
    const before = logged({ outcome: 'attempted', dateIso: '2026-01-01' });
    const view = await open({ routeId: single.id }, before);

    await save(view);
    expect(view.stored().logs).toHaveLength(2);
    expect(view.stored().logs[1]).toMatchObject({ outcome: 'sent', sendStyle: 'redpoint', dateIso: today });
    expect(view.stored().logs[1]).not.toHaveProperty('tries');
    expect(Haptics.notificationAsync).toHaveBeenCalled();
    expect(view.onClose).toHaveBeenCalledTimes(1);
    expect(view.getByText(`Redpoint · ${single.name}`)).toBeTruthy();

    await fireEvent.press(view.getByText('UNDO'));
    expect(view.stored()).toEqual(before);
  });

  it('keeps the rope warning visible when logging directly from the list', async () => {
    const route = ALL_ROUTES.find((r) => r.ropeWarning)!;
    const view = await open({ routeId: route.id });
    expect(view.getByTestId('log-rope-warning')).toHaveTextContent(route.ropeWarning!);
    expect(view.onClose).not.toHaveBeenCalled();
  });

  it('saves the chosen style, date, stars, felt grade and note', async () => {
    const view = await open({ routeId: single.id });
    expect(view.getByTestId('date-next').props.accessibilityState.disabled).toBe(true);
    await press(view, 'style-onsight');
    expect(view.getByTestId('one-try')).toBeTruthy();
    await press(view, 'date-prev');
    expect(view.queryByTestId('star-4')).toBeNull();
    await press(view, 'toggle-ratings');
    await press(view, 'star-4');
    await press(view, `felt-${single.gradeFr}`);
    await press(view, 'toggle-ratings');
    await type(view, 'log-notes', '  crimpy start  ');
    await save(view);

    expect(view.stored().logs[0]).toMatchObject({
      sendStyle: 'onsight', tries: 1, dateIso: shiftIso(today, -1), stars: 4,
      perceivedGradeFr: single.gradeFr, notes: 'crimpy start',
    });
  });

  it('records attempts with a number of tries or none, never zero', async () => {
    const view = await open({ routeId: single.id });
    await press(view, 'result-attempted');
    expect(view.queryByTestId('style-redpoint')).toBeNull();
    await type(view, 'tries', '0');
    await save(view);
    expect(view.getByTestId('tries-error')).toBeTruthy();
    expect(view.spies.edit).not.toHaveBeenCalled();

    await type(view, 'tries', '7');
    await save(view);
    expect(view.stored().logs[0]).toMatchObject({ outcome: 'attempted', tries: 7 });
    expect(view.stored().logs[0]).not.toHaveProperty('sendStyle');
  });

  it('marks a project apart from the result', async () => {
    const view = await open({ routeId: single.id });
    await press(view, 'result-attempted');
    await press(view, 'mark-project');
    await save(view);
    expect([view.stored().logs.length, view.stored().projectMarks.length]).toEqual([1, 1]);

    const marked = await open({ routeId: single.id }, view.stored());
    expect(marked.getByTestId('already-project')).toBeTruthy();
    expect(marked.queryByTestId('mark-project')).toBeNull();
  });

  it('keeps new guidebook pitches separate from the original matched climb', async () => {
    const original = logged({ climb: { kind: 'custom', cragId: multi.cragId, name: 'My wall' } });
    const climbId = original.climbs[0]!.id;
    const linked = apply(original, matchClimb(climbId, multi.id));
    const editing = await open({ logId: original.logs[0]!.id }, linked);
    expect(editing.queryByTestId('pitch-all')).toBeNull();
    const view = await open({ climbId }, linked);
    const pitch = multi.pitches![0]!.pitchLabel;
    await press(view, 'result-attempted');
    await press(view, `pitch-${pitch}`);
    await save(view);
    const after = apply(view.stored(), unmatchClimb(climbId));
    expect(after.logs).toContainEqual(original.logs[0]);
    expect(after.logs).toContainEqual(expect.objectContaining({ climbId: `route:${multi.id}`, pitchLabel: pitch }));
  });

  it('logs a single pitch of a multi-pitch route; other routes have no pitch picker', async () => {
    const pitch = multi.pitches![1]!;
    const view = await open({ routeId: multi.id });
    expect(view.getByTestId('pitch-all').props.accessibilityState.selected).toBe(true);
    await press(view, `pitch-${pitch.pitchLabel}`);
    await save(view);
    expect(view.stored().logs[0]).toMatchObject({ pitchLabel: pitch.pitchLabel });

    expect((await open({ routeId: single.id })).queryByTestId('pitch-all')).toBeNull();
  });

  it('never uppercases a grade on Felt like or pitch chips', async () => {
    const pitch = multi.pitches!.find((p) => /[a-c]/.test(p.gradeFr))!;
    const view = await open({ routeId: multi.id });
    await press(view, 'toggle-ratings');
    const felt = view.getAllByTestId(/^felt-.*[a-c]/)[0]!;
    expect(within(felt).getByText(String(felt.props.testID).replace('felt-', ''))).toHaveStyle({ textTransform: 'none' });
    expect(within(view.getByTestId(`pitch-${pitch.pitchLabel}`)).getByText(`${pitch.pitchLabel} · ${pitch.gradeFr}`)).toHaveStyle({
      textTransform: 'none',
    });
  });
});

describe('logging from My log', () => {
  it('asks for a climb and a result, with neither preselected', async () => {
    const view = await open();
    await save(view);
    expect(view.getByTestId('climb-error')).toBeTruthy();
    expect(view.getByTestId('outcome-error')).toBeTruthy();
    expect(view.spies.edit).not.toHaveBeenCalled();
    expect(view.getByTestId('result-sent').props.accessibilityState.selected).toBe(false);
  });

  it('searches guidebook routes and logs the one chosen', async () => {
    const view = await open();
    await press(view, 'climb-field');
    expect(view.getByText(`Showing 40 of ${ALL_ROUTES.length}. Type to narrow.`)).toBeTruthy();
    await type(view, 'climb-search', 'golden split');
    await press(view, 'pick-route-cantabaco-area-2-golden-split');
    await press(view, 'result-sent');
    await save(view);

    expect(view.stored().climbs[0]).toMatchObject({ routeId: 'cantabaco-area-2-golden-split', name: 'Golden Split' });
    expect(view.stored().logs[0]).not.toHaveProperty('sendStyle'); // unknown stays unknown
  });

  it('adds an unlisted climb under the typed name, which then heads the user’s own climbs', async () => {
    const view = await open();
    await press(view, 'climb-field');
    await type(view, 'climb-search', 'Blue Arete');
    await press(view, 'pick-custom');
    expect(view.getByTestId('route-name').props.value).toBe('Blue Arete');
    await press(view, 'result-attempted');
    await save(view);
    expect(view.getByTestId('crag-error')).toBeTruthy();

    await press(view, 'crag-field');
    await press(view, 'pick-poog');
    await type(view, 'grade-text', '6b+');
    await press(view, 'discipline-sport');
    await save(view);
    const [climb] = view.stored().climbs;
    expect(climb).toMatchObject({ name: 'Blue Arete', cragId: 'poog', gradeText: '6b+', discipline: 'sport' });
    expect(climb).not.toHaveProperty('routeId');

    const next = await open({}, view.stored());
    await press(next, 'climb-field');
    await press(next, `pick-climb-${climb!.id}`);
    await press(next, 'result-sent');
    await save(next);
    expect([next.stored().climbs.length, next.stored().logs.length]).toEqual([1, 2]);
  });
});

describe('“Same outing?”', () => {
  const visited = () => upsert(emptyJournal(), addVisit({ cragId: single.cragId, dateIso: today })(emptyJournal()).put);

  it('must be answered, with nothing preselected', async () => {
    const journal = visited();
    const view = await open({ routeId: single.id }, journal);
    const outing = `outing-${journal.sessions[0]!.id}`;
    expect(view.getByTestId(outing).props.accessibilityState.selected).toBe(false);
    expect(view.getByTestId('outing-separate').props.accessibilityState.selected).toBe(false);

    await save(view);
    expect(view.getByTestId('outing-error')).toBeTruthy();
    expect(view.spies.edit).not.toHaveBeenCalled();

    await press(view, outing);
    await save(view);
    expect(view.stored().logs[0]).toMatchObject({ sessionId: journal.sessions[0]!.id });
    expect(view.stored().logs[0]).not.toHaveProperty('dateIso');
  });

  it('can keep the line separate, and is not asked for another day', async () => {
    const view = await open({ routeId: single.id }, visited());
    await press(view, 'outing-separate');
    await save(view);
    expect(view.stored().logs[0]).not.toHaveProperty('sessionId');

    const other = await open({ routeId: single.id }, visited());
    await press(other, 'date-prev');
    expect(other.queryByTestId('outing-separate')).toBeNull();
  });
});

describe('editing a line', () => {
  const journal = () =>
    toJournal({
      ticks: [],
      entries: [{
        id: 'e', kind: 'climb', cragId: 'poog', cragName: 'Poog', region: 'Central Visayas', dateIso: '2026-01-05',
        routeName: 'Old Line', createdAt: '2026-01-05T00:00:00.000Z', updatedAt: '2026-01-05T00:00:00.000Z',
      }],
    });

  it('keeps a migrated entry without a result that way', async () => {
    const view = await open({ logId: 'entry:e' }, journal());
    expect(view.getByTestId('route-name').props.value).toBe('Old Line');
    expect(view.getByTestId('tries').props.value).toBe('');
    await type(view, 'log-notes', 'sharp holds');
    await save(view);

    expect(view.stored().logs[0]).toMatchObject({ id: 'entry:e', notes: 'sharp holds', dateIso: '2026-01-05' });
    expect(view.stored().logs[0]).not.toHaveProperty('outcome');
    expect(view.stored().logs[0]).not.toHaveProperty('tries');
  });

  it('asks before deleting, deletes only the line, and Undo restores it exactly', async () => {
    const before = logged({ project: true, notes: 'n', stars: 3 });
    const view = await open({ logId: before.logs[0]!.id }, before);

    await press(view, 'entry-delete');
    expect(view.getByText(/removed from My log and Route ticks/)).toBeTruthy();
    await press(view, 'confirm-keep');
    expect(view.spies.edit).not.toHaveBeenCalled();

    await press(view, 'entry-delete');
    await press(view, 'confirm-yes');
    expect(view.stored()).toEqual({ ...before, logs: [] });
    expect(view.onClose).toHaveBeenCalledTimes(1);

    await fireEvent.press(view.getByText('UNDO'));
    expect(view.stored()).toEqual(before);
  });

  it('says so when the line does not exist', async () => {
    expect((await open({ logId: 'nope' })).getByText('This entry no longer exists.')).toBeTruthy();
  });
});

describe('closing and failures', () => {
  it('closes at once when untouched, and asks before discarding input', async () => {
    const onCancel = jest.fn();
    const view = await open({ routeId: single.id, onCancel });
    await press(view, 'sheet-close');
    expect(onCancel).toHaveBeenCalledTimes(1);

    await type(view, 'log-notes', 'left foot high');
    await press(view, 'sheet-close');
    expect(view.getByTestId('discard-confirm')).toBeTruthy();
    await press(view, 'discard-confirm-keep');
    expect(view.queryByTestId('discard-confirm')).toBeNull();
    await press(view, 'sheet-close');
    await press(view, 'discard-confirm-yes');
    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(view.onClose).not.toHaveBeenCalled();
  });

  it('keeps a draft when the sheet is swiped away, and reports unsaved input', async () => {
    const onDirtyChange = jest.fn();
    const first = await open({ routeId: single.id, onDirtyChange });
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
    await type(first, 'log-notes', 'heel hook');
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    await first.unmount();

    expect((await open({ routeId: single.id })).getByTestId('log-notes').props.value).toBe('heel hook');
  });

  it('uses Android back to leave the picker, then to ask', async () => {
    const handlers: (() => unknown)[] = [];
    const spy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, handler) => {
      handlers.push(handler as () => unknown);
      return { remove: jest.fn() };
    });
    const view = await open();
    await press(view, 'result-sent');
    await press(view, 'climb-field');
    await act(() => void handlers.at(-1)!());
    expect(view.getByTestId('climb-field')).toBeTruthy();
    await act(() => void handlers.at(-1)!());
    expect(view.getByTestId('discard-confirm')).toBeTruthy();
    spy.mockRestore();
  });

  it('keeps the input when saving fails, and saves on retry', async () => {
    const view = await open({ routeId: single.id });
    view.spies.edit.mockImplementationOnce(() => {
      throw new Error('disk full');
    });
    await type(view, 'log-notes', 'keep me');
    await save(view);
    expect(view.getByTestId('entry-failure')).toHaveTextContent('Could not save. Try again.');
    expect(view.onClose).not.toHaveBeenCalled();
    expect(view.getByTestId('log-notes').props.value).toBe('keep me');

    await save(view);
    expect(view.onClose).toHaveBeenCalledTimes(1);
  });

  it('ignores hidden invalid tries when saving an Onsight or Flash', async () => {
    const view = await open({ routeId: single.id });
    await type(view, 'tries', '0');
    await press(view, 'style-onsight');
    expect(view.getByTestId('one-try')).toBeTruthy();
    await save(view);
    expect(view.onClose).toHaveBeenCalledTimes(1);
    expect(view.stored().logs[0]).toMatchObject({ sendStyle: 'onsight', tries: 1 });
  });

  it('shows a missing message when opened for a deleted climbId', async () => {
    const view = await open({ climbId: 'no-such-climb' });
    expect(view.getByText('This climb no longer exists.')).toBeTruthy();
  });

  it('updates offered sessions when a standalone custom climb moves to another crag', async () => {
    const withVisit = upsert(emptyJournal(), addVisit({ cragId: 'poog', dateIso: today })(emptyJournal()).put);
    const poogSession = withVisit.sessions[0]!;
    const journal = logged(
      { climb: { kind: 'custom', cragId: 'danao', name: 'Corner Crack' }, dateIso: today },
      withVisit,
    );
    const view = await open({ logId: journal.logs[0]!.id }, journal);
    expect(view.queryByTestId(`session-${poogSession.id}`)).toBeNull();

    await press(view, 'crag-field');
    await press(view, 'pick-poog');
    expect(view.getByTestId(`session-${poogSession.id}`)).toBeTruthy();
    await press(view, `session-${poogSession.id}`);
    await save(view);
    expect(view.onClose).toHaveBeenCalledTimes(1);
    expect(view.stored().logs[0]?.sessionId).toBe(poogSession.id);
    expect(view.stored().climbs[0]?.cragId).toBe('poog');
  });
});

describe('visit form', () => {
  async function openVisit(sessionId?: string, journal?: Journal) {
    const spies = makeSpies();
    const onClose = jest.fn();
    const view = await render(
      <Harness spies={spies} initialJournal={journal}>
        <VisitForm sessionId={sessionId} onClose={onClose} />
      </Harness>,
    );
    return { ...view, spies, onClose, stored: (): Journal => spies.journal.mock.calls.at(-1)?.[0] };
  }

  it('saves a day at a crag with no climbs', async () => {
    const view = await openVisit();
    await save(view);
    expect(view.getByTestId('crag-error')).toBeTruthy();
    await press(view, 'crag-field');
    await press(view, 'pick-poog');
    await type(view, 'visit-notes', 'rained out');
    await save(view);
    expect(view.stored().sessions[0]).toMatchObject({ cragId: 'poog', dateIso: today, notes: 'rained out' });
    expect(view.stored().climbs).toEqual([]);
  });

  it('deletes an empty visit with Undo', async () => {
    const journal = upsert(emptyJournal(), addVisit({ cragId: 'poog', dateIso: today })(emptyJournal()).put);
    const view = await openVisit(journal.sessions[0]!.id, journal);
    await press(view, 'entry-delete');
    await press(view, 'confirm-yes');
    expect(view.stored().sessions).toEqual([]);
    await fireEvent.press(view.getByText('UNDO'));
    expect(view.stored()).toEqual(journal);
  });

  it('keeps a visit with climbs: its crag is fixed and deleting it is a session delete', async () => {
    const empty = upsert(emptyJournal(), addVisit({ cragId: single.cragId, dateIso: today })(emptyJournal()).put);
    const journal = logged({ sessionId: empty.sessions[0]!.id }, empty);
    const view = await openVisit(journal.sessions[0]!.id, journal);
    expect(view.getByTestId('crag-fixed')).toBeTruthy();
    expect(view.getByTestId('visit-climbs')).toBeTruthy();
    expect(view.getByTestId('entry-delete')).toHaveTextContent('Delete session');
  });
});

describe('the keyboard', () => {
  it('scrolls to the note itself, not past it to the fields below', async () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
    const addListener = jest.spyOn(Keyboard, 'addListener');
    const view = await open({ routeId: single.id });
    const show = addListener.mock.calls.find(([name]) => name === 'keyboardDidShow')![1];

    await fireEvent(view.getByTestId('note-field'), 'layout', { nativeEvent: { layout: { x: 0, y: 600, width: 300, height: 120 } } });
    await fireEvent(view.getByTestId('log-notes'), 'focus');
    expect(scrollTo).not.toHaveBeenCalled();

    await act(async () => show({ endCoordinates: { height: 280 } } as never));
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 600 - SHEET_HEADER_HEIGHT, animated: true });

    scrollTo.mockRestore();
    addListener.mockRestore();
  });
});

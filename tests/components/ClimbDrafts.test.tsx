/** Unsaved input restored after the session it was typed against has changed, or not. */
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import type { Journal } from '../../src/data/schema';
import { ClimbForm, type ClimbFormProps } from '../../src/components/logbook/ClimbForm';
import { addLine, reviseVisit, type Command } from '../../src/lib/journal-edit';
import { emptyJournal, upsert, without } from '../../src/lib/journal-merge';
import { Harness, makeSpies } from './harness';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const at = new Date('2026-12-02T08:00:00.000Z');
const day = '2026-12-01';
const moved = '2026-12-03';

const apply = (journal: Journal, command: Command) => {
  const change = command(journal);
  return upsert(without(journal, change.remove), change.put);
};

/** One attempt on a custom climb, in a session unless said otherwise. */
function logged(inSession = true) {
  const journal = apply(
    emptyJournal(),
    addLine(
      {
        climb: { kind: 'custom', cragId: 'cantabaco', name: 'Slab' },
        dateIso: day, outcome: 'attempted', newSession: inSession,
      },
      at,
    ),
  );
  return { journal, logId: journal.logs[0]!.id, sessionId: journal.sessions[0]?.id };
}

const moveSession = (journal: Journal, id: string) =>
  apply(journal, reviseVisit(id, { cragId: 'cantabaco', dateIso: moved }, new Date('2026-12-04T08:00:00.000Z')));

async function open(journal: Journal, props: Partial<ClimbFormProps>) {
  const spies = makeSpies();
  const view = await render(
    <Harness spies={spies} initialJournal={journal}>
      <ClimbForm onClose={jest.fn()} {...props} />
    </Harness>,
  );
  const stored = (): Journal => spies.journal.mock.calls.at(-1)?.[0] ?? journal;
  const note = () => view.getByTestId('log-notes').props.value as string;
  const type = (text: string) => fireEvent.changeText(view.getByTestId('log-notes'), text);
  const save = () => fireEvent.press(view.getByTestId('log-save'));
  return { ...view, stored, note, type, save };
}

/** Types a note, then leaves without saving, as a swipe on Android does. */
async function leaveDraft(journal: Journal, props: Partial<ClimbFormProps>) {
  const view = await open(journal, props);
  await view.type('half typed');
  await view.unmount();
}

it('restores the draft of a session entry while the session is unchanged', async () => {
  const { journal, logId, sessionId } = logged();
  await leaveDraft(journal, { logId });
  // Its notes are not part of what the draft depends on.
  const view = await open(
    apply(journal, reviseVisit(sessionId!, { cragId: 'cantabaco', dateIso: day, notes: 'windy' })),
    { logId },
  );
  expect(view.note()).toBe('half typed');
  await view.save();
  expect(view.stored().logs[0]).toMatchObject({ sessionId, notes: 'half typed' });
  expect(view.stored().logs[0]).not.toHaveProperty('dateIso');
});

it('drops the draft of a session entry after the session moved, and keeps it in the session', async () => {
  const { journal, logId, sessionId } = logged();
  await leaveDraft(journal, { logId });
  const view = await open(moveSession(journal, sessionId!), { logId });
  expect(view.note()).toBe('');
  expect(view.getByTestId('session-date')).toBeTruthy();

  await view.type('typed again');
  await view.save();
  expect(view.stored().logs[0]).toMatchObject({ sessionId, notes: 'typed again' });
  expect(view.stored().logs[0]).not.toHaveProperty('dateIso');
  expect(view.stored().sessions[0]).toMatchObject({ dateIso: moved });
});

it('restores an Add a climb draft while the session is unchanged', async () => {
  const { journal, sessionId } = logged();
  await leaveDraft(journal, { sessionId });
  expect((await open(journal, { sessionId })).note()).toBe('half typed');
});

it('starts an Add a climb draft again after the session moved, and saves into the session', async () => {
  const { journal, sessionId } = logged();
  const climbId = journal.climbs[0]!.id;
  const first = await open(journal, { sessionId });
  await fireEvent.press(first.getByTestId('climb-field'));
  await fireEvent.press(first.getByTestId(`pick-climb-${climbId}`));
  await fireEvent.press(first.getByTestId('result-sent'));
  await first.unmount();

  const view = await open(moveSession(journal, sessionId!), { sessionId });
  expect(view.getByTestId('result-sent').props.accessibilityState.selected).toBe(false);
  await fireEvent.press(view.getByTestId('climb-field'));
  await fireEvent.press(view.getByTestId(`pick-climb-${climbId}`));
  await fireEvent.press(view.getByTestId('result-sent'));
  await view.save();
  expect(view.stored().logs[1]).toMatchObject({ sessionId, outcome: 'sent' });
  expect(view.stored().logs[1]).not.toHaveProperty('dateIso');
});

it('restores the draft of a standalone entry, keeping its date and no session', async () => {
  const { journal, logId } = logged(false);
  await leaveDraft(journal, { logId });
  const view = await open(journal, { logId });
  expect(view.note()).toBe('half typed');
  await view.save();
  expect(view.stored().logs[0]).toMatchObject({ dateIso: day, notes: 'half typed' });
  expect(view.stored().logs[0]).not.toHaveProperty('sessionId');
});

it('drops a draft that was joining a session which has since moved', async () => {
  const { journal: alone, logId } = logged(false);
  const journal = apply(alone, addLine({
    climb: { kind: 'custom', cragId: 'cantabaco', name: 'Arete' }, dateIso: day, outcome: 'sent', newSession: true,
  }, at));
  const sessionId = journal.sessions[0]!.id;
  const first = await open(journal, { logId });
  await fireEvent.press(first.getByTestId(`session-${sessionId}`));
  await first.unmount();

  const view = await open(moveSession(journal, sessionId), { logId });
  expect(view.getByTestId('date-next')).toBeTruthy();
  await view.type('note');
  await view.save();
  const saved = view.stored().logs.find((l) => l.id === logId)!;
  expect(saved).toMatchObject({ dateIso: day, notes: 'note' });
  expect(saved).not.toHaveProperty('sessionId');
});

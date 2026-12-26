import { mockRouter } from './mocks';
import React from 'react';
import { fireEvent, render, within } from '@testing-library/react-native';
import { ALL_ROUTES } from '../../src/data';
import type { Journal } from '../../src/data/schema';
import type { GymSession } from '../../src/lib/social-types';
import { exportBackup, pickBackup } from '../../src/lib/backup';
import { BackupFormatError } from '../../src/lib/backup-format';
import { countRecords } from '../../src/lib/journal-adapter';
import { toJournal } from '../../src/lib/journal-convert';
import { addLine, addVisit, type Command, type NewLine } from '../../src/lib/journal-edit';
import { emptyJournal, upsert, without } from '../../src/lib/journal-merge';
import { createLogEntry } from '../../src/lib/log-entries';
import SettingsScreen from '../../app/settings';
import LogbookScreen from '../../app/(tabs)/logbook';
import { Harness, makeSpies, makeTick, type StoreSpies } from './harness';

jest.mock('../../src/lib/backup', () => ({ exportBackup: jest.fn(), pickBackup: jest.fn() }));

const [r1, r2] = ALL_ROUTES.filter((r) => r.cragId === 'cantabaco' && !r.isMultiPitch && r.gradeSortIndex != null);
const multi = ALL_ROUTES.find((r) => r.cragId === 'cantabaco' && (r.pitches?.length ?? 0) >= 2)!;
if (!r1 || !r2) throw new Error('fixture routes missing');
const ticks = [
  makeTick({ id: 'a', routeId: r1.id, style: 'onsight' }),
  makeTick({ id: 'b', routeId: r2.id, style: 'project', dateIso: '2026-12-09' }),
];

const apply = (journal: Journal, command: Command) => {
  const change = command(journal);
  return upsert(without(journal, change.remove), change.put);
};
const log = (journal: Journal, patch: Partial<NewLine>) =>
  apply(journal, addLine({ climb: { kind: 'route', routeId: r1.id }, dateIso: '2026-12-01', outcome: 'sent', ...patch }));

type View = Awaited<ReturnType<typeof render>>;

async function open(props: Omit<React.ComponentProps<typeof Harness>, 'children'> = {}, spies: StoreSpies = makeSpies(), settings = false) {
  const view = await render(
    <Harness spies={spies} {...props}>
      <LogbookScreen />
      {settings ? <SettingsScreen /> : null}
    </Harness>,
  );
  return { ...view, spies, stored: (): Journal => spies.journal.mock.calls.at(-1)?.[0] };
}
const withSettings = (props: Parameters<typeof open>[0] = {}) => open(props, makeSpies(), true);
const press = (view: View, testID: string) => fireEvent.press(view.getByTestId(testID));
async function openLog(props: Parameters<typeof open>[0] = {}) {
  const view = await open(props);
  await press(view, 'view-log');
  return view;
}

beforeEach(() => {
  jest.clearAllMocks();
  (exportBackup as jest.Mock).mockImplementation(async (journal) => countRecords(journal));
});

describe('Route ticks', () => {
  it('shows one row per route, dated and styled by its first send', async () => {
    let journal = log(emptyJournal(), { sendStyle: 'toprope', dateIso: '2026-11-01' });
    journal = log(journal, { sendStyle: 'flash', dateIso: '2026-12-01' });
    journal = log(journal, { climb: { kind: 'route', routeId: r2.id }, dateIso: '2026-12-02' });
    const view = await open({ initialJournal: journal });

    expect(view.getAllByTestId(/^(date-|route-tick-cantabaco)/).map((n) => n.props.testID)).toEqual([
      'date-2026-12-02',
      `route-tick-${r2.id}`,
      'date-2026-11-01',
      `route-tick-${r1.id}`,
    ]);
    expect(view.getByTestId(`route-tick-meta-${r1.id}`)).toHaveTextContent('TOP ROPE · 2 SENDS · CANTABACO');
    // No style was recorded: none is invented.
    expect(view.getByTestId(`route-tick-meta-${r2.id}`)).toHaveTextContent('SENT · CANTABACO');
    expect(view.getByText(/^2 SENDS · 0 PROJECTS/)).toBeTruthy();
  });

  it('counts a route once in totals, pyramid and progress, and opens it', async () => {
    const view = await open({ initialTicks: ticks });
    expect(view.getByText(`1 SEND · 1 PROJECT · HARDEST ${r1.gradeFr}`)).toBeTruthy();
    expect(view.getByTestId(`pyramid-row-${r1.gradeFr}`)).toBeTruthy();
    expect(view.getByTestId('progress-cantabaco').props.accessibilityLabel).toMatch(/^Cantabaco, 1 of \d+ sent/);

    await press(view, `route-tick-${r1.id}`);
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/route/[routeId]', params: { routeId: r1.id } });
    await press(view, 'progress-cantabaco');
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/routes', params: { cragId: 'cantabaco' } });
  });

  it('deletes a route’s only send after asking, keeps everything else, and Undo restores it', async () => {
    const journal = log(log(emptyJournal(), { outcome: 'attempted', project: true }), { notes: 'n' });
    const view = await open({ initialJournal: journal });

    await press(view, `route-tick-action-${r1.id}`);
    expect(view.getByText(/also removed from My log/)).toBeTruthy();
    await press(view, 'confirm-keep');
    expect(view.spies.edit).not.toHaveBeenCalled();

    await press(view, `route-tick-action-${r1.id}`);
    await press(view, 'confirm-yes');
    expect(view.stored()).toEqual({ ...journal, logs: [journal.logs[0]] });
    expect(view.queryByTestId(`route-tick-${r1.id}`)).toBeNull();
    expect(view.getByTestId(`project-${r1.id}`)).toBeTruthy();

    await fireEvent.press(view.getByText('UNDO'));
    expect(view.stored().logs).toHaveLength(2);
    expect(view.getByTestId(`route-tick-${r1.id}`)).toBeTruthy();
  });

  it('opens the history instead when there are several sends', async () => {
    const view = await open({ initialJournal: log(log(emptyJournal(), {}), { dateIso: '2026-12-02' }) });
    await press(view, `route-tick-action-${r1.id}`);
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/history', params: { climb: `route:${r1.id}` } });
    expect(view.queryByTestId('confirm')).toBeNull();
    expect(view.spies.edit).not.toHaveBeenCalled();
  });

  it('keeps pitch sends apart in Partial sends, counting toward nothing', async () => {
    const climb = { kind: 'route' as const, routeId: multi.id };
    let journal = log(emptyJournal(), { climb, pitchLabel: 'P2' });
    journal = log(journal, { climb, pitchLabel: 'P1' });
    const view = await open({ initialJournal: journal });

    expect(view.getByTestId(`partial-${multi.id}-meta`)).toHaveTextContent('PARTIAL · PITCH P1, P2 · LAST 01 DEC 2026');
    expect(view.queryByTestId(`route-tick-${multi.id}`)).toBeNull();
    expect(view.getByText('0 SENDS · 0 PROJECTS')).toBeTruthy();
    expect(view.queryByTestId(/^pyramid-row-/)).toBeNull();
    expect(view.getByTestId('progress-cantabaco').props.accessibilityLabel).toMatch(/^Cantabaco, 0 of/);

    const whole = await open({ initialJournal: log(journal, { climb }) });
    expect(whole.queryByTestId('partials')).toBeNull();
    expect(whole.getByTestId(`route-tick-${multi.id}`)).toBeTruthy();
  });

  it('shows an empty state and prevents empty exports', async () => {
    const view = await withSettings();
    expect(view.getByText('No ticks yet.')).toBeTruthy();
    await press(view, 'export');
    expect(exportBackup).not.toHaveBeenCalled();
    expect(view.getByText('Nothing to export yet.')).toBeTruthy();
  });
});

it('keeps empty profile views focused on logging', async () => {
  const view = await open();
  await press(view, 'view-activity');
  expect(view.queryByTestId('profile-activity-filter-all')).toBeNull();
  await press(view, 'view-gym');
  expect(view.queryByTestId('gym-filter-all')).toBeNull();
  expect(view.queryByTestId('open-log-chooser')).toBeNull();
  await press(view, 'log-gym-session-btn');
  expect(mockRouter.push).toHaveBeenCalledWith('/entry/gym-session');
});

describe('My log', () => {
  const visit = createLogEntry({ kind: 'visit', cragId: 'poog', dateIso: '2026-12-08' }, new Date('2026-12-08T00:00:00Z'));
  const history = () => {
    let journal = toJournal({ ticks, entries: [visit] });
    journal = log(journal, {
      climb: { kind: 'custom', cragId: 'poog', name: 'Blue Arete' }, outcome: 'attempted', tries: 3, dateIso: '2025-03-01',
    });
    return journal;
  };

  it('opens on Route ticks and switches both ways, with backup kept in Settings', async () => {
    const view = await open({ initialJournal: history() });
    expect(view.getByTestId('view-ticks').props.accessibilityState.selected).toBe(true);
    expect(view.queryByTestId('export')).toBeNull();
    await press(view, 'view-log');
    expect(view.queryByTestId('export')).toBeNull();
    await press(view, 'view-ticks');
    expect(view.getByTestId('logbook-totals')).toBeTruthy();
  });

  it('lists sends, attempts, projects and visits, marking custom climbs', async () => {
    const journal = history();
    const custom = journal.logs.at(-1)!;
    const view = await openLog({ initialJournal: journal });

    expect(view.getByTestId('line-a-meta')).toHaveTextContent('ONSIGHT', { exact: false });
    expect(view.getByTestId(`line-${custom.id}-meta`)).toHaveTextContent('CUSTOM · ATTEMPTED · 3 TRIES · POOG');
    expect(view.getByTestId('mark-b-meta')).toHaveTextContent('MARKED AS PROJECT', { exact: false });
    expect(view.getByTestId(`visit-${visit.id}`)).toBeTruthy();
    expect(view.getByTestId('activity-totals')).toHaveTextContent('2 CLIMBS · 1 SENT · 2 CRAG DAYS');

    await press(view, 'line-a');
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/entry/[entryId]', params: { entryId: 'a' } });
    await press(view, `visit-${visit.id}`);
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/entry/[entryId]', params: { entryId: visit.id, type: 'visit' } });
    await press(view, 'log-climb');
    expect(mockRouter.push).toHaveBeenCalledWith('/entry/new');
    await press(view, 'add-visit');
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/entry/new', params: { kind: 'visit' } });
  });

  it('shows the climbs of a visit under it', async () => {
    const empty = apply(emptyJournal(), addVisit({ cragId: 'cantabaco', dateIso: '2026-12-01' }));
    const sessionId = empty.sessions[0]!.id;
    const view = await openLog({ initialJournal: log(empty, { sessionId }) });
    expect(view.getByTestId(`session-${sessionId}-meta`)).toHaveTextContent('SESSION · 1 CLIMB');
    expect(view.queryByTestId(`visit-${sessionId}`)).toBeNull();
  });

  it('switches project status in both views and resets it when leaving Projects', async () => {
    const journal = log(history(), {
      climb: { kind: 'custom', cragId: 'poog', name: 'Green Roof' }, project: true, outcome: 'sent',
    });
    const custom = journal.climbs.at(-1)!;
    const view = await openLog({ initialJournal: journal });
    expect(view.queryByTestId('filter-project-active')).toBeNull();
    await press(view, 'filter-projects');
    await press(view, 'filter-project-active');
    expect(view.getByTestId('mark-b-meta')).toBeTruthy();
    expect(view.queryByText('Green Roof')).toBeNull();
    await press(view, 'filter-project-completed');
    expect(view.queryByTestId('mark-b-meta')).toBeNull();
    await press(view, 'list-climbs');
    expect(view.getByTestId('climb-' + custom.id)).toBeTruthy();
    await press(view, 'filter-project-active');
    expect(view.queryByTestId('climb-' + custom.id)).toBeNull();
    await press(view, 'filter-all');
    await press(view, 'filter-projects');
    expect(view.getByTestId('filter-project-all').props.accessibilityState.selected).toBe(true);
    expect(view.getByTestId('climb-' + custom.id)).toBeTruthy();
  });

  it('scopes totals and expanded statistics by year and restores all years', async () => {
    let journal = log(emptyJournal(), { dateIso: '2025-12-31', outcome: 'attempted', tries: 7, newSession: true });
    journal = log(journal, { dateIso: '2026-01-01', tries: 4, newSession: true });
    const view = await openLog({ initialJournal: journal });
    await fireEvent.press(view.getByRole('button', { name: 'All-time statistics' }));
    await fireEvent.press(view.getByTestId('filter-year-2025'));
    expect(view.getByRole('button', { name: '2025 statistics' }).props.accessibilityState.expanded).toBe(true);
    expect(view.getByTestId('activity-totals')).toHaveTextContent('1 CLIMB · 0 SENT · 1 CRAG DAY');
    expect(view.getByText('1 visit')).toBeTruthy();
    expect(view.getByText('7')).toBeTruthy();
    await fireEvent.press(view.getByTestId('filter-year-all'));
    expect(view.getByTestId('activity-totals')).toHaveTextContent('1 CLIMB · 1 SENT · 2 CRAG DAYS');
    expect(view.getByText('2 visits')).toBeTruthy();
    expect(view.getByText('11')).toBeTruthy();
  });

  it('expands all-time statistics for one project sent after 12 tries across three sessions', async () => {
    let journal = log(emptyJournal(), { outcome: 'attempted', project: true, tries: 5, newSession: true });
    journal = log(journal, { dateIso: '2026-12-02', outcome: 'attempted', tries: 4, newSession: true });
    journal = log(journal, { dateIso: '2026-12-03', tries: 3, newSession: true });
    journal = apply(journal, addVisit({ cragId: 'poog', dateIso: '2026-12-04' }));
    const view = await openLog({ initialJournal: journal });
    const toggle = () => view.getByRole('button', { name: 'All-time statistics' });

    expect(view.getByTestId('activity-totals')).toHaveTextContent('1 CLIMB · 1 SENT · 3 CRAG DAYS');
    expect(toggle().props.accessibilityState.expanded).toBe(false);
    expect(view.queryByText('Recorded sessions')).toBeNull();
    await fireEvent.press(toggle());

    expect(toggle().props.accessibilityState.expanded).toBe(true);
    expect(view.getByText('Climbing days')).toBeTruthy();
    expect(view.getByText('Recorded sessions')).toBeTruthy();
    expect(view.getAllByText('3')).toHaveLength(2);
    expect(view.getByText('Tries')).toBeTruthy();
    expect(view.getByText('12')).toBeTruthy();
    expect(view.getByText('Projects completed')).toBeTruthy();
    expect(view.getByText('1')).toBeTruthy();
    expect(view.getByRole('header', { name: 'Most visited crags' })).toBeTruthy();
    expect(view.getByText('3 visits')).toBeTruthy();
    expect(view.getByText('1 visit')).toBeTruthy();

    await press(view, 'filter-visits');
    expect(view.getByText('12')).toBeTruthy();
    await fireEvent.press(toggle());
    expect(toggle().props.accessibilityState.expanded).toBe(false);
    expect(view.queryByText('12')).toBeNull();
  });

  it('searches and filters, keeps the choice, and clears an empty result', async () => {
    const view = await openLog({ initialJournal: history() });
    await fireEvent.changeText(view.getByTestId('log-search'), 'blue');
    expect(view.queryByTestId('line-a')).toBeNull();
    await press(view, 'view-ticks');
    await press(view, 'view-log');
    expect(view.getByTestId('log-search').props.value).toBe('blue');

    await press(view, 'filter-source-guidebook');
    expect(view.getByText('Nothing matches this search and these filters.')).toBeTruthy();
    await press(view, 'filter-clear');
    await press(view, 'filter-visits');
    expect(view.getByTestId(`visit-${visit.id}`)).toBeTruthy();
    expect(view.queryByTestId('line-a')).toBeNull();
  });

  it('lists one row per climb, custom ones labelled, and opens the history', async () => {
    const journal = history();
    const custom = journal.climbs.at(-1)!;
    const view = await openLog({ initialJournal: journal });
    await press(view, 'list-climbs');

    expect(view.getByTestId(`climb-${custom.id}-meta`)).toHaveTextContent('CUSTOM · NOT SENT · 3 TRIES · POOG');
    expect(view.queryByTestId('filter-visits')).toBeNull();
    await press(view, `climb-${custom.id}`);
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/history', params: { climb: `custom:${custom.id}` } });
  });

  it('has an empty state, and shows loading or a failed read instead of one', async () => {
    expect((await openLog()).getByText('Nothing in your log yet. Log a climb or start a session.')).toBeTruthy();
    expect((await openLog({ ready: false })).getByText('Loading your log…')).toBeTruthy();

    const failed = await openLog({ ready: false, loadError: 'Could not load your logbook.' });
    await press(failed, 'load-retry');
    expect(failed.spies.reloadAll).toHaveBeenCalled();
  });
});

describe('backup', () => {
  it('counts both record types on export and import', async () => {
    const visit = createLogEntry({ kind: 'visit', cragId: 'cantabaco', dateIso: '2026-12-09' });
    const another = createLogEntry({ kind: 'visit', cragId: 'poog', dateIso: '2026-12-08' });
    const incoming = toJournal({ ticks: [ticks[0]!, makeTick({ id: 'c', routeId: r2.id, style: 'flash' })], entries: [another] });
    (pickBackup as jest.Mock).mockResolvedValueOnce({ kind: 'ok', journal: incoming });
    const view = await withSettings({ initialTicks: ticks, initialEntries: [visit] });

    await press(view, 'export');
    expect(view.getByText('Backup ready to share: 2 ticks and 1 log entry.')).toBeTruthy();
    await press(view, 'import');
    expect(view.getByText('1 tick and 1 log entry added. 1 already here')).toBeTruthy();
    expect(view.getByTestId(`route-tick-${r2.id}`)).toBeTruthy();
  });

  it('exports and reports a climb without any log lines or project marks', async () => {
    const recorded = log(emptyJournal(), { climb: { kind: 'custom', cragId: 'poog', name: 'Blue Arete' } });
    const journal = { ...recorded, logs: [] };
    const source = await withSettings({ initialJournal: journal });
    await press(source, 'export');
    expect(exportBackup).toHaveBeenCalledWith(journal, expect.any(String));
    expect(source.getByText('Backup ready to share: 1 climb without entries.')).toBeTruthy();

    (pickBackup as jest.Mock).mockResolvedValueOnce({ kind: 'ok', journal });
    const destination = await withSettings();
    await press(destination, 'import');
    expect(destination.getByText('1 climb without entries added')).toBeTruthy();
    expect(destination.stored()).toEqual(journal);
    await press(destination, 'view-log');
    await press(destination, 'view-saved-climbs');
    expect(destination.getByText('Blue Arete')).toBeTruthy();
  });

  it('says when a changed climb or session was kept as it is on this phone', async () => {
    const journal = log(emptyJournal(), { climb: { kind: 'custom', cragId: 'poog', name: 'Blue Arete' } });
    const older = { ...journal, climbs: journal.climbs.map((c) => ({ ...c, name: 'Old name' })) };
    (pickBackup as jest.Mock).mockResolvedValueOnce({ kind: 'ok', journal: older });
    const view = await withSettings({ initialJournal: journal });

    await press(view, 'import');
    expect(view.getByText('Nothing added. 1 changed session or climb kept as on this phone.')).toBeTruthy();
  });

  it.each([
    [new BackupFormatError('Not exported: the tick dated 2026-12-09 has invalid stars.'), 'Not exported: the tick dated 2026-12-09 has invalid stars.'],
    [new Error('native'), 'Export failed.'],
  ])('explains why an export failed (%s)', async (error, message) => {
    (exportBackup as jest.Mock).mockRejectedValueOnce(error);
    const view = await withSettings({ initialTicks: ticks });
    await press(view, 'export');
    expect(view.getByText(message)).toBeTruthy();
    expect(view.queryByText(/ready to share/)).toBeNull();
  });

  it('writes no file when the database cannot be read', async () => {
    const view = await withSettings({ initialTicks: ticks });
    view.spies.readBackup.mockImplementation(() => {
      throw new Error('read failed');
    });
    await press(view, 'export');
    expect(exportBackup).not.toHaveBeenCalled();
    expect(view.getByText('Export failed.')).toBeTruthy();
  });

  it('shows why a file is rejected, and that a failed import is safe to retry', async () => {
    (pickBackup as jest.Mock).mockResolvedValueOnce({ kind: 'error', message: 'Not a SugboCrags backup.' });
    const view = await withSettings();
    await press(view, 'import');
    expect(view.getByText('Not a SugboCrags backup.')).toBeTruthy();

    (pickBackup as jest.Mock).mockResolvedValueOnce({ kind: 'ok', journal: toJournal({ ticks: [ticks[0]!], entries: [] }) });
    view.spies.importBackup.mockImplementation(() => {
      throw new Error('disk full');
    });
    await press(view, 'import');
    expect(view.getByText('Import failed. You can safely try again.')).toBeTruthy();
    expect(view.queryByTestId(`route-tick-${r1.id}`)).toBeNull();
  });
});

const gymSession: GymSession = {
  id: 'gym-1',
  gymId: 'rock-on-cebu',
  gymName: 'Rock On Boulder Gym',
  city: 'Cebu City',
  region: 'Central Visayas',
  dateIso: '2026-12-16',
  durationMinutes: 90,
  focus: 'projecting',
  disciplines: ['bouldering'],
  notes: 'Board climbs',
  visibility: 'followers',
  createdAt: '2026-12-16T18:00:00Z',
  updatedAt: '2026-12-16T18:00:00Z',
};

describe('Profile', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows Personal Profile header, Gym tab, and Log/Settings actions on LogbookScreen', async () => {
    const view = await render(
      <Harness initialGymSessions={[gymSession]}>
        <LogbookScreen />
      </Harness>,
    );

    expect(view.getByTestId('profile-stats-strip')).toHaveTextContent('1 indoor · 1 day');

    await fireEvent.press(view.getByTestId('view-activity'));
    expect(view.getByTestId('activity-card-local-gym:gym-1')).toBeTruthy();
    await fireEvent.press(view.getByTestId('profile-activity-filter-private'));
    expect(view.queryByTestId('activity-card-local-gym:gym-1')).toBeNull();
    expect(view.getByTestId('profile-activity-reset')).toBeTruthy();
    await fireEvent.press(view.getByTestId('profile-activity-reset'));
    expect(view.getByTestId('activity-card-local-gym:gym-1')).toBeTruthy();

    await fireEvent.press(view.getByTestId('view-gym'));
    expect(within(view.getByTestId('gym-session-row-gym-1')).getByText('Rock On Boulder Gym')).toBeTruthy();

    await fireEvent.press(view.getByTestId('edit-profile-btn'));
    await fireEvent.changeText(view.getByTestId('edit-profile-name'), 'Ace Climber');
    await fireEvent.press(view.getByTestId('save-profile-btn'));
    expect(view.getByText('Ace Climber')).toBeTruthy();

    expect(view.queryByTestId('open-log-chooser')).toBeNull();
    await fireEvent.press(view.getByTestId('view-ticks'));
    await fireEvent.press(view.getByTestId('open-log-chooser'));
    expect(mockRouter.push).toHaveBeenCalledWith('/entry/choose');
    await fireEvent.press(view.getByTestId('open-settings'));
    expect(mockRouter.push).toHaveBeenCalledWith('/settings');
  });

  it('edits home region, home gym, and home crag using searchable pickers', async () => {
    const view = await render(
      <Harness>
        <LogbookScreen />
      </Harness>,
    );

    expect(view.queryByTestId('profile-home-places')).toBeNull();

    expect(view.queryByTestId('profile-follow-counts')).toBeNull();
    await fireEvent.press(view.getByTestId('edit-profile-btn'));

    // Home region opens a searchable picker instead of rendering all chips inline
    expect(view.queryByTestId('pick-region-Davao Region')).toBeNull();
    await fireEvent.press(view.getByTestId('edit-profile-region'));
    await fireEvent.changeText(view.getByTestId('region-search'), 'davao');
    expect(view.getByTestId('pick-region-Davao Region')).toBeTruthy();
    expect(view.queryByTestId('pick-region-NCR')).toBeNull();
    await fireEvent.press(view.getByTestId('pick-region-Davao Region'));
    expect(view.getByTestId('edit-profile-region-value')).toHaveTextContent('Davao Region');

    // Home gym picker hides custom-gym input for profile catalog IDs
    await fireEvent.press(view.getByTestId('edit-profile-gym'));
    expect(view.queryByTestId('custom-gym-input')).toBeNull();
    await fireEvent.changeText(view.getByTestId('gym-search'), 'climb central');
    await fireEvent.press(view.getByTestId('pick-gym-climb-central-manila'));
    expect(view.getByTestId('edit-profile-gym-value')).toHaveTextContent('Climb Central Manila');

    // Home crag picker selects a catalog crag
    await fireEvent.press(view.getByTestId('edit-profile-crag'));
    await fireEvent.changeText(view.getByTestId('crag-search'), 'cantabaco');
    await fireEvent.press(view.getByTestId('pick-cantabaco'));
    expect(view.getByTestId('edit-profile-crag-value')).toHaveTextContent('Cantabaco');

    await fireEvent.press(view.getByTestId('save-profile-btn'));
    expect(view.getByText('@you · Davao Region')).toBeTruthy();
    expect(view.getByTestId('profile-home-places')).toHaveTextContent('Climb Central Manila · Cantabaco');

    // Clearing removes home places cleanly
    await fireEvent.press(view.getByTestId('edit-profile-btn'));
    await fireEvent.press(view.getByTestId('edit-profile-gym'));
    await fireEvent.press(view.getByTestId('clear-gym-btn'));
    await fireEvent.press(view.getByTestId('edit-profile-crag'));
    await fireEvent.press(view.getByTestId('clear-crag-btn'));
    await fireEvent.press(view.getByTestId('save-profile-btn'));
    expect(view.queryByTestId('profile-home-places')).toBeNull();
  });
});

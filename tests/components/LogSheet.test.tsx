import './mocks';
import React from 'react';
import { fireEvent, render, within } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { ALL_ROUTES } from '../../src/data';
import { todayIso } from '../../src/lib/ticks';
import { TickRow } from '../../src/components/ticks/TickRow';
import { LogSheet } from '../../src/components/ticks/LogSheet';
import { drawsLabel, RouteSheet } from '../../src/components/ticks/RouteSheet';
import { shiftIso } from '../../src/components/ticks/dates';
import { Harness, makeSpies, makeTick } from './harness';

const single = ALL_ROUTES.find((r) => !r.isMultiPitch && r.gradeSortIndex != null);
const multi = ALL_ROUTES.find((r) => r.isMultiPitch && (r.pitches?.length ?? 0) >= 2);
const roped = ALL_ROUTES.find((r) => r.ropeWarning && r.description);
if (!single || !multi || !roped) throw new Error('fixture routes missing');

describe('LogSheet', () => {
  it('saves with defaults (redpoint, today), closes, and Undo deletes the tick', async () => {
    const spies = makeSpies();
    const onClose = jest.fn();
    const { getByTestId, getByText, queryByText } = await render(
      <Harness spies={spies}>
        <LogSheet routeId={single.id} onClose={onClose} />
      </Harness>,
    );

    await fireEvent.press(getByTestId('log-save'));

    expect(spies.logTick).toHaveBeenCalledTimes(1);
    expect(spies.logTick).toHaveBeenCalledWith(
      expect.objectContaining({ routeId: single.id, style: 'redpoint', dateIso: todayIso(), pitchLabel: undefined }),
    );
    expect(Haptics.notificationAsync).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(getByText(`Redpoint · ${single.name}`)).toBeTruthy();

    await fireEvent.press(getByText('UNDO'));
    expect(spies.removeTick).toHaveBeenCalledTimes(1);
    expect(queryByText(`Redpoint · ${single.name}`)).toBeNull();
  });

  it('saves the chosen style, date, stars, felt grade and note', async () => {
    const spies = makeSpies();
    const { getByTestId } = await render(
      <Harness spies={spies}>
        <LogSheet routeId={single.id} onClose={jest.fn()} />
      </Harness>,
    );

    expect(getByTestId('date-next').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(getByTestId('style-onsight'));
    await fireEvent.press(getByTestId('date-prev'));
    await fireEvent.press(getByTestId('star-4'));
    await fireEvent.press(getByTestId(`felt-${single.gradeFr}`));
    await fireEvent.changeText(getByTestId('log-notes'), '  crimpy start  ');
    await fireEvent.press(getByTestId('log-save'));

    expect(spies.logTick).toHaveBeenCalledWith({
      routeId: single.id,
      style: 'onsight',
      dateIso: shiftIso(todayIso(), -1),
      pitchLabel: undefined,
      stars: 4,
      perceivedGradeFr: single.gradeFr,
      betaNotes: 'crimpy start',
    });
  });

  it('logs a single pitch of a multi-pitch route; single-pitch routes have no pitch picker', async () => {
    const spies = makeSpies();
    const pitch = multi.pitches?.[1];
    if (!pitch) throw new Error('fixture pitch missing');
    const view = await render(
      <Harness spies={spies}>
        <LogSheet routeId={multi.id} onClose={jest.fn()} />
      </Harness>,
    );

    expect(view.getByTestId('pitch-all').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(view.getByTestId(`pitch-${pitch.pitchLabel}`));
    await fireEvent.press(view.getByTestId('log-save'));
    expect(spies.logTick).toHaveBeenCalledWith(expect.objectContaining({ routeId: multi.id, pitchLabel: pitch.pitchLabel }));

    const singleView = await render(
      <Harness>
        <LogSheet routeId={single.id} onClose={jest.fn()} />
      </Harness>,
    );
    expect(singleView.queryByTestId('pitch-all')).toBeNull();
  });
});

describe('LogSheet: grades, project, closing', () => {
  it('never uppercases a grade on Felt like or pitch chips', async () => {
    const pitch = multi.pitches?.find((p) => /[a-c]/.test(p.gradeFr));
    if (!pitch) throw new Error('fixture pitch missing');
    const view = await render(
      <Harness>
        <LogSheet routeId={multi.id} onClose={jest.fn()} />
      </Harness>,
    );

    const felt = view.getAllByTestId(/^felt-.*[a-c]/)[0];
    if (!felt) throw new Error('no lettered grade chip');
    const grade = String(felt.props.testID).replace('felt-', '');
    expect(within(felt).getByText(grade)).toHaveStyle({ textTransform: 'none' });
    expect(within(view.getByTestId(`pitch-${pitch.pitchLabel}`)).getByText(`${pitch.pitchLabel} · ${pitch.gradeFr}`)).toHaveStyle({
      textTransform: 'none',
    });
  });

  it('keeps grade case in a tick row while uppercasing the rest', async () => {
    const tick = makeTick({ id: 't1', routeId: single.id, style: 'redpoint', perceivedGradeFr: '6a+' });
    const { getByTestId } = await render(
      <Harness>
        <TickRow tick={tick} route={single} place="Cantabaco" onDelete={jest.fn()} />
      </Harness>,
    );
    expect(getByTestId('tick-meta-t1')).toHaveTextContent('REDPOINT · 01 DEC 2026 · FELT 6a+ · CANTABACO');
  });

  it('has no Project style; a send removes the project tick and Undo restores it', async () => {
    const spies = makeSpies();
    const project = makeTick({ id: 'p1', routeId: single.id, style: 'project' });
    const { getByTestId, queryByTestId, getByText } = await render(
      <Harness spies={spies} initialTicks={[project]}>
        <LogSheet routeId={single.id} onClose={jest.fn()} />
      </Harness>,
    );

    expect(queryByTestId('style-project')).toBeNull();

    await fireEvent.press(getByTestId('log-save'));
    expect(spies.logTick).toHaveBeenCalledWith(expect.objectContaining({ routeId: single.id, style: 'redpoint' }));
    expect(spies.removeTick).toHaveBeenCalledWith('p1');

    await fireEvent.press(getByText('UNDO'));
    expect(spies.removeTick).toHaveBeenCalledTimes(2);
    expect(spies.importTicks).toHaveBeenCalledWith([project]);
  });

  it('closes at once when untouched, and asks before discarding a note', async () => {
    const onClose = jest.fn();
    const onCancel = jest.fn();
    const { getByTestId, queryByTestId } = await render(
      <Harness>
        <LogSheet routeId={single.id} onClose={onClose} onCancel={onCancel} />
      </Harness>,
    );

    await fireEvent.press(getByTestId('sheet-close'));
    expect(onCancel).toHaveBeenCalledTimes(1);

    await fireEvent.changeText(getByTestId('log-notes'), 'left foot high');
    await fireEvent.press(getByTestId('sheet-close'));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(getByTestId('discard-confirm')).toBeTruthy();

    await fireEvent.press(getByTestId('discard-keep'));
    expect(queryByTestId('discard-confirm')).toBeNull();
    expect(getByTestId('log-save')).toBeTruthy();

    await fireEvent.press(getByTestId('sheet-close'));
    await fireEvent.press(getByTestId('discard-yes'));
    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps a draft when the sheet is swiped away, and reports unsaved input', async () => {
    const onDirtyChange = jest.fn();
    const first = await render(
      <Harness>
        <LogSheet routeId={single.id} onClose={jest.fn()} onDirtyChange={onDirtyChange} />
      </Harness>,
    );
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
    await fireEvent.changeText(first.getByTestId('log-notes'), 'heel hook at the roof');
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    await first.unmount(); // swipe-dismiss: no save, no Discard

    const second = await render(
      <Harness>
        <LogSheet routeId={single.id} onClose={jest.fn()} onCancel={jest.fn()} />
      </Harness>,
    );
    expect(second.getByTestId('log-notes').props.value).toBe('heel hook at the roof');

    // Discard clears it for next time.
    await fireEvent.press(second.getByTestId('sheet-close'));
    await fireEvent.press(second.getByTestId('discard-yes'));
    await second.unmount();
    const third = await render(
      <Harness>
        <LogSheet routeId={single.id} onClose={jest.fn()} />
      </Harness>,
    );
    expect(third.getByTestId('log-notes').props.value).toBe('');
  });
});

describe('RouteSheet', () => {
  it('shows rope warning, description and your ticks; Log ascent calls through', async () => {
    const onLog = jest.fn();
    const onClose = jest.fn();
    const { getByTestId, getByText } = await render(
      <Harness initialTicks={[makeTick({ id: 't1', routeId: roped.id, style: 'flash' })]}>
        <RouteSheet routeId={roped.id} onLog={onLog} onClose={onClose} />
      </Harness>,
    );

    expect(getByText(roped.name)).toBeTruthy();
    expect(getByTestId('rope-warning')).toHaveTextContent(roped.ropeWarning ?? '', { exact: false });
    expect(getByText('Flash')).toBeTruthy();

    await fireEvent.press(getByTestId('log-ascent'));
    expect(onLog).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByTestId('sheet-close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('lists every pitch of a multi-pitch route and toggles Project', async () => {
    const spies = makeSpies();
    const { getByTestId, getAllByText } = await render(
      <Harness spies={spies}>
        <RouteSheet routeId={multi.id} onLog={jest.fn()} onClose={jest.fn()} />
      </Harness>,
    );

    for (const p of multi.pitches ?? []) expect(getAllByText(p.pitchLabel).length).toBeGreaterThan(0);
    // Pitch bolts carry the same unit as the single-pitch line.
    expect(drawsLabel('13+anchor')).toBe('13 bolts + anchor');
    expect(drawsLabel('1+anchor')).toBe('1 bolt + anchor');
    expect(drawsLabel('6')).toBe('6 bolts');
    expect(drawsLabel('1')).toBe('1 bolt');
    const counted = (multi.pitches ?? []).find((p) => /^\d+(\+anchor)?$/.test(p.quickdrawsDisplay));
    if (!counted) throw new Error('fixture pitch missing');
    expect(getAllByText(drawsLabel(counted.quickdrawsDisplay).toUpperCase()).length).toBeGreaterThan(0);

    await fireEvent.press(getByTestId('project-toggle'));
    expect(spies.logTick).toHaveBeenCalledWith(expect.objectContaining({ routeId: multi.id, style: 'project' }));
    expect(getByTestId('project-toggle').props.accessibilityState.selected).toBe(true);

    await fireEvent.press(getByTestId('project-toggle'));
    expect(spies.removeTick).toHaveBeenCalledTimes(1);
    expect(getByTestId('project-toggle').props.accessibilityState.selected).toBe(false);
  });

  it('dismisses a stale toast when switching to another route', async () => {
    const spies = makeSpies();
    const { getByTestId, queryByText, rerender } = await render(
      <Harness spies={spies}>
        <RouteSheet routeId={multi.id} onLog={jest.fn()} onClose={jest.fn()} />
      </Harness>,
    );

    await fireEvent.press(getByTestId('project-toggle'));
    expect(queryByText('Project added')).toBeTruthy();

    await rerender(
      <Harness spies={spies}>
        <RouteSheet routeId={single.id} onLog={jest.fn()} onClose={jest.fn()} />
      </Harness>,
    );
    expect(queryByText('Project added')).toBeNull();
  });
});

import './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { ALL_ROUTES } from '../../src/data';
import { todayIso } from '../../src/lib/ticks';
import { LogSheet } from '../../src/components/ticks/LogSheet';
import { RouteSheet } from '../../src/components/ticks/RouteSheet';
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

describe('RouteSheet', () => {
  it('shows rope warning, description and your ticks; Log ascent calls through', async () => {
    const onLog = jest.fn();
    const { getByTestId, getByText } = await render(
      <Harness initialTicks={[makeTick({ id: 't1', routeId: roped.id, style: 'flash' })]}>
        <RouteSheet routeId={roped.id} onLog={onLog} />
      </Harness>,
    );

    expect(getByText(roped.name)).toBeTruthy();
    expect(getByTestId('rope-warning')).toHaveTextContent(roped.ropeWarning ?? '', { exact: false });
    expect(getByText('Flash')).toBeTruthy();

    await fireEvent.press(getByTestId('log-ascent'));
    expect(onLog).toHaveBeenCalledTimes(1);
  });

  it('lists every pitch of a multi-pitch route and toggles Project', async () => {
    const spies = makeSpies();
    const { getByTestId, getAllByText } = await render(
      <Harness spies={spies}>
        <RouteSheet routeId={multi.id} onLog={jest.fn()} />
      </Harness>,
    );

    for (const p of multi.pitches ?? []) expect(getAllByText(p.pitchLabel).length).toBeGreaterThan(0);

    await fireEvent.press(getByTestId('project-toggle'));
    expect(spies.logTick).toHaveBeenCalledWith(expect.objectContaining({ routeId: multi.id, style: 'project' }));
    expect(getByTestId('project-toggle').props.accessibilityState.selected).toBe(true);

    await fireEvent.press(getByTestId('project-toggle'));
    expect(spies.removeTick).toHaveBeenCalledTimes(1);
    expect(getByTestId('project-toggle').props.accessibilityState.selected).toBe(false);
  });
});

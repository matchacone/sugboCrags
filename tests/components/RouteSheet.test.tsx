import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ALL_ROUTES } from '../../src/data';
import { drawsLabel, RouteSheet } from '../../src/components/ticks/RouteSheet';
import { Harness } from './harness';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const single = ALL_ROUTES.find((r) => !r.isMultiPitch && r.gradeSortIndex != null);
const multi = ALL_ROUTES.find((r) => r.isMultiPitch && (r.pitches?.length ?? 0) >= 2);
if (!single || !multi) throw new Error('fixture routes missing');

const sheet = (routeId: string) => (
  <Harness>
    <RouteSheet routeId={routeId} onLog={jest.fn()} onClose={jest.fn()} onOpenHistory={jest.fn()} onOpenLine={jest.fn()} />
  </Harness>
);

describe('RouteSheet', () => {
  it('labels pitch bolts with the same unit as the single-pitch line', async () => {
    expect(drawsLabel('13+anchor')).toBe('13 bolts + anchor');
    expect(drawsLabel('1+anchor')).toBe('1 bolt + anchor');
    expect(drawsLabel('6')).toBe('6 bolts');
    expect(drawsLabel('1')).toBe('1 bolt');

    const { getAllByText } = await render(sheet(multi.id));
    const counted = (multi.pitches ?? []).find((p) => /^\d+(\+anchor)?$/.test(p.quickdrawsDisplay));
    if (!counted) throw new Error('fixture pitch missing');
    expect(getAllByText(drawsLabel(counted.quickdrawsDisplay).toUpperCase()).length).toBeGreaterThan(0);
  });

  it('dismisses a stale toast when switching to another route', async () => {
    const { getByTestId, queryByText, rerender } = await render(sheet(multi.id));

    await fireEvent.press(getByTestId('project-toggle'));
    expect(queryByText('Project added')).toBeTruthy();

    await rerender(sheet(single.id));
    expect(queryByText('Project added')).toBeNull();
  });
});

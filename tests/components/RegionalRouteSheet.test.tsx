import { mockRouter, mockSearchParams } from './mocks';
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { openURL } from 'expo-linking';
import LogScreen from '../../app/log/[routeId]';
import RouteScreen from '../../app/route/[routeId]';
import type { Journal } from '../../src/data/schema';
import { clearDraft } from '../../src/components/logbook/formState';
import { Harness, makeSpies } from './harness';

const ID = 'thecrag-824131530';

beforeEach(() => {
  jest.clearAllMocks();
  clearDraft('personal:wawa-montalban:White Streak');
});

it('shows what theCrag states, credits it, and leads to the log and the crag page', async () => {
  mockSearchParams.current = { routeId: ID };
  const view = await render(<Harness><RouteScreen /></Harness>);
  expect(view.getByText('White Streak')).toBeTruthy();
  expect(view.getByText('12 m · 5 bolts')).toBeTruthy();
  expect(view.getByText('Wawa (Montalban) · El Kanto')).toBeTruthy();
  expect(view.queryByTestId('project-toggle')).toBeNull();

  await fireEvent.press(view.getByText('View on theCrag'));
  expect(openURL).toHaveBeenCalledWith('https://www.thecrag.com/en/climbing/philippines/manila/route/824131530');
  await fireEvent.press(view.getByTestId('regional-log'));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/log/[routeId]', params: { routeId: ID, over: 'route' } });
  await fireEvent.press(view.getByTestId('regional-open-crag'));
  expect(mockRouter.replace).toHaveBeenCalledWith({
    pathname: '/crag-overview',
    params: { cragId: 'wawa-montalban', wall: 'wawa-montalban-el-kanto' },
  });
});

it('does not link back to the crag page it came from, and handles an unknown route', async () => {
  mockSearchParams.current = { routeId: ID, from: 'crag' };
  const view = await render(<Harness><RouteScreen /></Harness>);
  expect(view.queryByTestId('regional-open-crag')).toBeNull();
  mockSearchParams.current = { routeId: 'thecrag-0' };
  await view.rerender(<Harness><RouteScreen /></Harness>);
  expect(view.getByText('Route not found.')).toBeTruthy();
});

it('logs a personal climb, never a route tick, and reuses it the next time', async () => {
  mockSearchParams.current = { routeId: ID };
  const spies = makeSpies();
  const view = await render(<Harness spies={spies}><LogScreen /></Harness>);
  expect(view.getByTestId('route-name').props.value).toBe('White Streak');
  expect(view.getByTestId('grade-text').props.value).toBe('7c');
  await fireEvent.press(view.getByText('Save'));
  await waitFor(() => expect(spies.journal).toHaveBeenCalled());
  const saved = spies.journal.mock.calls[0][0] as Journal;
  expect(saved.climbs).toHaveLength(1);
  expect(saved.climbs[0]).toMatchObject({ cragId: 'wawa-montalban', name: 'White Streak', gradeText: '7c', discipline: 'sport' });
  expect(saved.climbs[0]).not.toHaveProperty('routeId');
  expect(JSON.stringify(saved)).not.toContain('thecrag');

  const again = makeSpies();
  const second = await render(<Harness initialJournal={saved} spies={again}><LogScreen /></Harness>);
  await fireEvent.press(second.getAllByText('Save').at(-1)!);
  await waitFor(() => expect(again.journal).toHaveBeenCalled());
  const both = again.journal.mock.calls[0][0] as Journal;
  expect(both.climbs).toHaveLength(1);
  expect(both.logs).toHaveLength(2);
});

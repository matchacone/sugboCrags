import { mockRouter, mockSearchParams } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { openURL } from 'expo-linking';
import CragOverviewScreen from '../../app/crag-overview';
import { getRegionalRoutes, PHILIPPINES } from '../../src/data';
import { Harness } from './harness';

async function open(cragId: string) {
  mockSearchParams.current = { cragId };
  return render(
    <Harness>
      <CragOverviewScreen />
    </Harness>,
  );
}

beforeEach(() => jest.clearAllMocks());

it('shows full offline details, access notes, Log visit, and Directions for an active overview crag', async () => {
  const crag = PHILIPPINES.crags.find((c) => c.id === 'wawa-montalban')!;
  const view = await open(crag.id);

  expect(view.getByText(crag.name)).toBeTruthy();
  expect(view.getByText(crag.summary)).toBeTruthy();
  expect(view.getByTestId('overview-crag-access')).toHaveTextContent(crag.accessNotes!, { exact: false });
  expect(view.getByText('Sources')).toBeTruthy();
  expect(view.getByText(`Last reviewed ${PHILIPPINES.lastReviewed}`)).toBeTruthy();

  await fireEvent.press(view.getByTestId('overview-crag-log'));
  expect(mockRouter.push).toHaveBeenCalledWith({
    pathname: '/entry/new',
    params: { kind: 'visit', cragId: crag.id },
  });

  await fireEvent.press(view.getByTestId('overview-crag-directions'));
  expect(openURL).toHaveBeenCalledWith(expect.stringContaining(encodeURIComponent(crag.name)));
});

it('shows full caution advisory for unverified/disputed crags', async () => {
  const crag = PHILIPPINES.crags.find((c) => c.id === 'masungi')!;
  const view = await open(crag.id);
  expect(view.getByTestId(`overview-crag-status-${crag.id}`)).toHaveTextContent('Unverified');
  expect(view.getByText('Access advisory')).toBeTruthy();
  expect(view.getByTestId('overview-crag-access')).toHaveTextContent('DENR', { exact: false });
});

it('offers full guide redirect if opened with a full Cebu crag ID', async () => {
  const view = await open('cantabaco');
  await fireEvent.press(view.getByTestId('overview-open-full-guide'));
  expect(mockRouter.replace).toHaveBeenCalledWith({
    pathname: '/crag/[cragId]',
    params: { cragId: 'cantabaco' },
  });
});

it('handles a missing overview crag cleanly', async () => {
  mockRouter.canGoBack.mockReturnValueOnce(false);
  const view = await open('missing');
  expect(view.getByText('This crag is no longer in the directory.')).toBeTruthy();
  await fireEvent.press(view.getByLabelText('Go back'));
  expect(mockRouter.replace).toHaveBeenCalledWith('/');
});

it('lists walls and routes with theCrag credited, and opens the route sheet', async () => {
  const view = await open('wawa-montalban');
  expect(view.getByTestId('overview-crag-route-stats')).toHaveTextContent('75 sport routes', { exact: false });
  expect(view.getByText('Route data: theCrag')).toBeTruthy();
  expect(view.queryByText('White Streak')).toBeNull();

  const wall = view.getByTestId('wall-wawa-montalban-el-kanto');
  expect(wall.props.accessibilityState).toMatchObject({ expanded: false });
  await fireEvent.press(wall);
  expect(view.getByText('White Streak')).toBeTruthy();
  expect(view.getByText('12 m · 5 bolts')).toBeTruthy();
  expect(view.getByText('7c')).toBeTruthy();

  await fireEvent.press(view.getByTestId('regional-route-824131530'));
  expect(mockRouter.push).toHaveBeenLastCalledWith({
    pathname: '/route/[routeId]',
    params: { routeId: 'thecrag-824131530', from: 'crag' },
  });
});

it('opens the wall it was linked to', async () => {
  mockSearchParams.current = { cragId: 'wawa-montalban', wall: 'wawa-montalban-el-kanto' };
  const view = await render(
    <Harness>
      <CragOverviewScreen />
    </Harness>,
  );
  expect(view.getByText('White Streak')).toBeTruthy();
  expect(view.queryByText('Tjoy')).toBeNull();
  await fireEvent.press(view.getByTestId('overview-browse-routes'));
  expect(mockRouter.push).toHaveBeenLastCalledWith({
    pathname: '/routes',
    params: { cragId: 'wawa-montalban', search: expect.stringMatching(/^overview-\d+$/) },
  });
});

it('opens a single wall by default, says when a grade is missing, and keeps the access warning', async () => {
  const view = await open('tubungan-iloilo');
  expect(view.getByText('Unknown #1')).toBeTruthy();
  expect(view.getAllByText('Grade not listed')).toHaveLength(4);
  expect(view.getByTestId('overview-crag-status-tubungan-iloilo')).toHaveTextContent('Unverified');
  expect(view.getByText('Access advisory')).toBeTruthy();
});

it.each(PHILIPPINES.crags.map((c) => c.id))('shows an info page for %s', async (id) => {
  const crag = PHILIPPINES.crags.find((c) => c.id === id)!;
  const view = await open(id);
  expect(view.getByText(crag.name)).toBeTruthy();
  expect(view.getByText(crag.summary)).toBeTruthy();
  if (crag.accessNotes) {
    expect(view.getByTestId('overview-crag-access')).toHaveTextContent(crag.accessNotes, { exact: false });
  }
  expect(view.getByText(getRegionalRoutes(id) ? 'Walls & routes' : 'No route list yet')).toBeTruthy();
});

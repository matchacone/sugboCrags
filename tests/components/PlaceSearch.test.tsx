import { mockRouter, mockSearchParams } from './mocks';
import React from 'react';
import { fireEvent, render, within } from '@testing-library/react-native';
import { CRAG_DIRECTORY, GYMS, PHILIPPINES } from '../../src/data';
import CragsHomeScreen from '../../app/(tabs)/explore';
import RoutesScreen from '../../app/(tabs)/routes';
import { Harness } from './harness';

beforeEach(() => {
  jest.clearAllMocks();
  mockSearchParams.current = {};
});

async function openSearch(text: string) {
  const view = await render(<Harness><CragsHomeScreen /></Harness>);
  await fireEvent.press(view.getByTestId('home-search'));
  await fireEvent.changeText(view.getByTestId('place-search-input'), text);
  return view;
}

it('filters Mindanao gyms by discipline and map availability without losing the query', async () => {
  const view = await openSearch('Mindanao');
  const tap = (id: string) => fireEvent.press(view.getByTestId(id));
  await tap('scope-Gyms');
  await tap('discipline-bouldering');
  expect(view.queryAllByTestId(/^result-crag-/)).toHaveLength(0);
  expect(view.getByTestId('result-gym-tropeak-climbing-siargao')).toBeTruthy();
  expect(view.getByTestId('result-gym-siargao-climbing')).toBeTruthy();
  await tap('gym-on-map');
  expect(view.getByTestId('result-gym-boulder24-davao')).toBeTruthy();
  expect(view.getByTestId('result-gym-tropeak-climbing-siargao')).toBeTruthy();
  expect(view.queryByTestId('result-gym-siargao-climbing')).toBeNull();
  await tap('discipline-top-rope');
  expect(view.getByText('No gyms match these filters.')).toBeTruthy();
  await tap('gym-on-map');
  expect(view.getByTestId('result-gym-siargao-climbing')).toBeTruthy();
  expect(view.queryByTestId('result-gym-boulder24-davao')).toBeNull();
  await tap('scope-All');
  expect(view.getByTestId('place-search-input').props.value).toBe('Mindanao');
  expect(view.getByTestId('result-gym-boulder24-davao')).toBeTruthy();
});

it('switches between crags and routes and limits suggestions to the selected gyms', async () => {
  const view = await openSearch('Cantabaco');
  const tap = (id: string) => fireEvent.press(view.getByTestId(id));
  await tap('scope-Crags');
  expect(view.getByTestId('result-crag-cantabaco')).toBeTruthy();
  expect(view.queryByTestId('search-all-routes')).toBeNull();
  await tap('scope-Routes');
  expect(view.queryByTestId('result-crag-cantabaco')).toBeNull();
  expect(view.getByTestId('search-all-routes')).toBeTruthy();
  await tap('scope-Gyms');
  await tap('discipline-lead');
  await fireEvent.changeText(view.getByTestId('place-search-input'), 'Climb Shcak');
  expect(view.getByTestId('search-similar')).toBeTruthy();
  expect(view.getByTestId('result-gym-climb-shack-lipa')).toBeTruthy();
});

it('opens a crag found by its province on the map', async () => {
  const view = await openSearch('rizal');
  await fireEvent.press(view.getByTestId('result-crag-wawa-montalban'));
  expect(view.queryByTestId('place-search')).toBeNull();
  expect(view.getAllByText(/Wawa \(Montalban\)/).length).toBeGreaterThan(0);
});

it('lists a crag that is not on the map, with its status', async () => {
  const hidden = CRAG_DIRECTORY.find((c) => c.status === 'unknown')!;
  const view = await openSearch(hidden.name);
  expect(view.getByTestId(`result-crag-${hidden.id}`)).toBeTruthy();
  expect(view.getAllByText('Unverified').length).toBeGreaterThan(0);
});

it('shows all gyms and keeps unverified bouldering results off the map', async () => {
  const view = await openSearch('gyms');
  expect(view.getAllByTestId(/^result-gym-/)).toHaveLength(GYMS.gyms.length + PHILIPPINES.gyms.length);
  await fireEvent.changeText(view.getByTestId('place-search-input'), 'bouldering gyms siargao');
  expect(view.queryByTestId('search-similar')).toBeNull();
  const row = within(view.getByTestId('result-gym-siargao-climbing'));
  expect(row.getByText('Unverified')).toBeTruthy();
  expect(row.getByRole('link', { name: 'Maps, Siargao Climbing (Padel & Palms)' })).toBeTruthy();
  expect(row.queryByRole('button', { name: /Show on map/ })).toBeNull();
  await fireEvent.press(row.getByRole('button', { name: /Details for Siargao Climbing/ }));
  expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/gym', params: { gymId: 'siargao-climbing' } });
  await fireEvent.press(view.getByTestId('gym-info-tropeak-climbing-siargao'));
  expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/gym', params: { gymId: 'tropeak-climbing-siargao' } });
  await fireEvent.press(view.getByTestId('result-gym-tropeak-climbing-siargao'));
  expect(view.getByTestId('region-pin-item-tropeak-climbing-siargao')).toBeTruthy();
  expect(view.getByText(/Approximate pin/)).toBeTruthy();
});

it('shows access restrictions for an off-map crag in search', async () => {
  const view = await openSearch('Gigantes Islands');
  expect(within(view.getByTestId('result-crag-antonia-gigantes')).getByText(/Confirm climbing permission/)).toBeTruthy();
});

it('opens a route, and hands a long list to the Routes tab', async () => {
  const view = await openSearch('kalipay');
  await fireEvent.press(view.getByTestId('result-route-cantabaco-area-2-kalipay'));
  expect(mockRouter.push).toHaveBeenCalledWith({
    pathname: '/route/[routeId]',
    params: { routeId: 'cantabaco-area-2-kalipay' },
  });
  await fireEvent.changeText(view.getByTestId('place-search-input'), 'cantabaco');
  await fireEvent.press(view.getByTestId('search-all-routes'));
  expect(mockRouter.push).toHaveBeenLastCalledWith({
    pathname: '/routes',
    params: { q: 'cantabaco', search: expect.any(String) },
  });
});

it('labels similar names, and says when nothing matches', async () => {
  const view = await openSearch('kalpiay');
  expect(view.getByTestId('search-similar')).toBeTruthy();
  await fireEvent.changeText(view.getByTestId('place-search-input'), 'zzzzzzzz');
  expect(view.getByText('No crag, gym or route matches.')).toBeTruthy();
  await fireEvent.press(view.getByTestId('place-search-close'));
  expect(view.getByTestId('home-search')).toBeTruthy();
});

it('offers to clear filters that hide a match on the Routes tab', async () => {
  mockSearchParams.current = { q: 'kalipay', cragId: 'danao' };
  const view = await render(<Harness><RoutesScreen /></Harness>);
  await fireEvent.press(view.getByTestId('search-without-filters'));
  expect(view.getByTestId('route-row-cantabaco-area-2-kalipay')).toBeTruthy();
});

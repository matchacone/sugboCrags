import { mockRouter, mockSearchParams } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { CRAG_DIRECTORY } from '../../src/data';
import CragsHomeScreen from '../../app/(tabs)/index';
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

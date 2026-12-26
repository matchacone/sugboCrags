import { mockRouter, mockSearchParams } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { openURL } from 'expo-linking';
import CragScreen from '../../app/crag/[cragId]';
import SectorScreen from '../../app/crag/[cragId]/[sectorId]';
import LogSheetScreen from '../../app/log/[routeId]';
import RouteSheetScreen from '../../app/route/[routeId]';
import { CRAGS } from '../../src/data';
import { Harness, makeTick } from './harness';

beforeEach(() => jest.clearAllMocks());

it.each(CRAGS)('opens every sector in $name and keeps the crag filter', async (crag) => {
  mockSearchParams.current = { cragId: crag.id };
  const view = await render(<Harness><CragScreen /></Harness>);
  expect(view.getAllByTestId(/^month-/)).toHaveLength(12);
  expect(view.getAllByTestId(/^sector-/)).toHaveLength(crag.sectors.length);
  expect(view.getByText('Hardware')).toBeTruthy();
  expect(view.getByText(crag.hardwareNotes)).toBeTruthy();
  if (crag.access.coordinationRequired) {
    expect(view.getAllByText(crag.access.accessAdvisory!)).toHaveLength(1);
    expect(view.getByText('Coordinate before visiting')).toBeTruthy();
  }
  for (const sector of crag.sectors) {
    await fireEvent.press(view.getByTestId('sector-' + sector.id));
    expect(mockRouter.push).toHaveBeenLastCalledWith({
      pathname: '/crag/[cragId]/[sectorId]', params: { cragId: crag.id, sectorId: sector.id },
    });
  }
  await fireEvent.press(view.getByTestId('crag-routes'));
  expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/routes', params: { cragId: crag.id, search: expect.any(String) } });
  expect(openURL).not.toHaveBeenCalled();
  await fireEvent.press(view.getByTestId('crag-directions'));
  expect(openURL).toHaveBeenCalledWith(expect.stringContaining(encodeURIComponent(crag.coordinates.googleMapsQuery)));
  await fireEvent.press(view.getByTestId('crag-log-visit'));
  expect(mockRouter.push).toHaveBeenLastCalledWith({
    pathname: '/entry/new',
    params: { kind: 'visit', cragId: crag.id },
  });
});

it('reaches the log sheet from a sector and counts a repeated send once', async () => {
  const crag = CRAGS[0]!;
  const sector = crag.sectors[0]!;
  const routeId = sector.routes[1]!.id;
  mockSearchParams.current = { cragId: crag.id };
  const view = await render(
    <Harness initialTicks={['one', 'two'].map((id) => makeTick({ id, routeId: sector.routes[0]!.id }))}><CragScreen /></Harness>,
  );
  expect(view.getByText('1 sent')).toBeTruthy();
  await fireEvent.press(view.getByTestId('sector-' + sector.id));
  mockSearchParams.current = mockRouter.push.mock.calls.at(-1)![0].params;
  await view.rerender(<Harness><SectorScreen /></Harness>);
  await fireEvent.press(view.getByTestId('sector-route-' + routeId));
  mockSearchParams.current = mockRouter.push.mock.calls.at(-1)![0].params;
  await view.rerender(<Harness><RouteSheetScreen /></Harness>);
  await fireEvent.press(view.getByTestId('log-ascent'));
  expect(mockRouter.push).toHaveBeenLastCalledWith({ pathname: '/log/[routeId]', params: { routeId, over: 'route' } });
  mockSearchParams.current = mockRouter.push.mock.calls.at(-1)![0].params;
  await view.rerender(<Harness><LogSheetScreen /></Harness>);
  await fireEvent.press(view.getByTestId('log-save'));
  expect(mockRouter.dismiss).toHaveBeenCalledWith(2);
  mockSearchParams.current = { cragId: crag.id, sectorId: sector.id };
  await view.rerender(<Harness><SectorScreen /></Harness>);
  const state = () => view.getByTestId('sector-route-' + routeId).props.accessibilityLabel;
  expect(state()).toContain(', Sent');
  await fireEvent.press(view.getByText('UNDO'));
  expect(state()).not.toContain(', Sent');
});

it('recovers from an unknown guide opened directly', async () => {
  mockSearchParams.current = { cragId: 'missing' };
  mockRouter.canGoBack.mockReturnValueOnce(false);
  const view = await render(<Harness><CragScreen /></Harness>);
  await fireEvent.press(view.getByText('Back to crags'));
  expect(mockRouter.replace).toHaveBeenCalledWith('/');
});

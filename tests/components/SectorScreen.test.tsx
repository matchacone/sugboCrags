import { mockRouter, mockSearchParams } from './mocks';
import React from 'react';
import { fireEvent, render, within } from '@testing-library/react-native';
import SectorScreen from '../../app/crag/[cragId]/[sectorId]';
import { ALL_SECTORS, getSector } from '../../src/data';
import type { TickEntry } from '../../src/data/schema';
import { Harness, makeTick } from './harness';

async function open(params: Record<string, string>, initialTicks: TickEntry[] = []) {
  mockSearchParams.current = params;
  return render(
    <Harness initialTicks={initialTicks}>
      <SectorScreen />
    </Harness>,
  );
}

beforeEach(() => jest.clearAllMocks());

it.each(ALL_SECTORS)('shows the bundled route manifest for $id', async (sector) => {
  const view = await open({ cragId: sector.cragId, sectorId: sector.id });
  expect(view.getByRole('header', { name: sector.name })).toBeTruthy();
  expect(view.getByText('SAVED OFFLINE')).toBeTruthy();
  if (sector.summary) expect(view.getByText(sector.summary)).toBeTruthy();
  if (sector.shadeWindow) expect(view.getByText(sector.shadeWindow)).toBeTruthy();
  if (sector.approachNotes) expect(view.getByText(sector.approachNotes)).toBeTruthy();
  const rows = view.getAllByRole('button', { name: /^Route / });
  expect(rows).toHaveLength(sector.routes.length);
  sector.routes.forEach((route, index) => {
    const row = within(rows[index]!);
    expect(rows[index]).toHaveProp('testID', 'sector-route-' + route.id);
    expect(row.getByText(String(route.topoNumber).padStart(2, '0'))).toBeTruthy();
    expect(row.getByText(route.name)).toBeTruthy();
    if (route.ropeWarning) expect(row.getByText(route.ropeWarning)).toBeTruthy();
    expect(!!view.queryByTestId('rope-tag-' + route.id)).toBe(!!route.ropeWarning);
    if (route.description) expect(row.getByText(route.description)).toBeTruthy();
  });
});

it('labels Mansorela numbering and returns to its crag from a direct link', async () => {
  mockRouter.canGoBack.mockReturnValueOnce(false);
  const view = await open({ cragId: 'mansorela', sectorId: 'mansorela-main-wall' });
  expect(view.getByText(/Numbered right to left/)).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: 'Back to Mansorela' }));
  expect(mockRouter.replace).toHaveBeenCalledWith({
    pathname: '/crag/[cragId]',
    params: { cragId: 'mansorela' },
  });
});

it('uses whole-route tick state and opens the selected route sheet', async () => {
  const sector = getSector('cantabaco-area-1')!;
  const [sent, project, partial] = sector.routes;
  if (!sent || !project || !partial) throw new Error('Expected three Area 1 routes');
  const view = await open({ cragId: sector.cragId, sectorId: sector.id }, [
    makeTick({ id: 'sent', routeId: sent.id }),
    makeTick({ id: 'project', routeId: project.id, style: 'project' }),
    makeTick({ id: 'partial', routeId: partial.id, pitchLabel: 'P1' }),
  ]);
  expect(view.getByTestId('sector-route-' + sent.id).props.accessibilityLabel).toContain(', Sent');
  expect(view.getByTestId('sector-route-' + project.id).props.accessibilityLabel).toContain(', Project');
  expect(view.getByTestId('sector-route-' + partial.id).props.accessibilityLabel).not.toContain(', Sent');

  await fireEvent.press(view.getByTestId('sector-route-' + project.id));
  expect(mockRouter.push).toHaveBeenCalledWith({
    pathname: '/route/[routeId]',
    params: { routeId: project.id },
  });
  await fireEvent.press(view.getByRole('button', { name: 'Back to Cantabaco' }));
  expect(mockRouter.back).toHaveBeenCalled();
});

it.each<Record<string, string>>([
  { cragId: 'poog', sectorId: 'cantabaco-area-1' },
  { cragId: 'poog', sectorId: 'missing' },
  { cragId: 'poog' },
])('handles an unavailable sector under $cragId ($sectorId)', async (params) => {
  mockRouter.canGoBack.mockReturnValueOnce(false);
  const view = await open(params);
  expect(view.getByRole('header', { name: 'Sector unavailable' })).toBeTruthy();
  expect(view.queryByRole('button', { name: /^Route / })).toBeNull();
  expect(view.queryByText('SAVED OFFLINE')).toBeNull();
  await fireEvent.press(view.getByRole('button', { name: 'Back to Poog' }));
  expect(mockRouter.replace).toHaveBeenCalledWith({
    pathname: '/crag/[cragId]',
    params: { cragId: 'poog' },
  });
});

it('returns to Crags when the parent crag is unknown', async () => {
  mockRouter.canGoBack.mockReturnValueOnce(false);
  const view = await open({ cragId: 'missing', sectorId: 'cantabaco-area-1' });
  expect(view.getByRole('header', { name: 'Sector unavailable' })).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: 'Back to Crags' }));
  expect(mockRouter.replace).toHaveBeenCalledWith('/');
});
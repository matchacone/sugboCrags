import { mockRouter, mockSearchParams } from './mocks';
import React, { useState } from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ALL_ROUTES } from '../../src/data';
import { filterRoutes, type RouteFilter } from '../../src/lib/filters';
import { RouteFilterBar } from '../../src/components/routes/RouteFilterBar';
import { RouteListRow } from '../../src/components/routes/RouteListRow';
import { filterFromParams } from '../../src/components/routes/filterState';
import RoutesScreen from '../../app/(tabs)/routes';
import { Harness, makeTick } from './harness';

const TOTAL = ALL_ROUTES.length;
const count = (f: RouteFilter) => filterRoutes(ALL_ROUTES, f).length;

function Bar({ initial = {} }: { initial?: RouteFilter }) {
  const [filter, setFilter] = useState<RouteFilter>(initial);
  return (
    <RouteFilterBar filter={filter} onChange={setFilter} matchCount={count(filter)} totalCount={TOTAL} initiallyExpanded />
  );
}

describe('RouteFilterBar', () => {
  it('shows all routes, narrows with each chip, and resets in one tap', async () => {
    const { getByTestId, queryByTestId } = await render(
      <Harness>
        <Bar />
      </Harness>,
    );

    expect(getByTestId('match-count')).toHaveTextContent(`${TOTAL} routes`);
    expect(queryByTestId('filters-reset')).toBeNull();

    await fireEvent.press(getByTestId('crag-danao'));
    expect(getByTestId('match-count')).toHaveTextContent(`${count({ cragIds: ['danao'] })} of ${TOTAL}`);

    await fireEvent.press(getByTestId('toggle-rope'));
    const both = count({ cragIds: ['danao'], ropeWarningOnly: true });
    expect(both).toBeGreaterThan(0);
    expect(getByTestId('match-count')).toHaveTextContent(`${both} of ${TOTAL}`);
    expect(getByTestId('toggle-rope').props.accessibilityState.selected).toBe(true);

    // The sheet button always says how many routes the list will show.
    expect(getByTestId('filters-show')).toHaveTextContent(`Show ${both} routes`);
    expect(getByTestId('filters-toggle')).toHaveTextContent('Filters · 2');

    await fireEvent.press(getByTestId('filters-reset'));
    expect(getByTestId('match-count')).toHaveTextContent(`${TOTAL} routes`);
    expect(getByTestId('toggle-rope').props.accessibilityState.selected).toBe(false);

    await fireEvent.press(getByTestId('filters-show'));
    expect(queryByTestId('filters-sheet')).toBeNull();
    expect(getByTestId('match-count')).toBeTruthy();
  });

  it('filters by search text and grade band', async () => {
    const { getByTestId } = await render(
      <Harness>
        <Bar />
      </Harness>,
    );

    await fireEvent.changeText(getByTestId('route-search'), 'king of danao');
    expect(getByTestId('match-count')).toHaveTextContent(`${count({ query: 'king of danao' })} of ${TOTAL}`);

    await fireEvent.changeText(getByTestId('route-search'), '');
    await fireEvent.press(getByTestId('band-elite'));
    expect(getByTestId('match-count')).toHaveTextContent(`${count({ bands: ['elite'] })} of ${TOTAL}`);
  });

  it('removes a crag from the bar and keeps the grade selection', async () => {
    const view = await render(
      <Harness>
        <Bar initial={{ cragIds: ['poog'], bands: ['intermediate'] }} />
      </Harness>,
    );
    await fireEvent.press(view.getByTestId('remove-crag-poog'));
    expect(view.queryByTestId('remove-crag-poog')).toBeNull();
    expect(view.getByTestId('band-intermediate').props.accessibilityState.selected).toBe(true);
    expect(view.getByTestId('match-count')).toHaveTextContent(`${count({ bands: ['intermediate'] })} of ${TOTAL}`);
  });

  it('single-select groups swap rather than stack', async () => {
    const { getByTestId } = await render(
      <Harness>
        <Bar />
      </Harness>,
    );

    await fireEvent.press(getByTestId('draws-8'));
    await fireEvent.press(getByTestId('draws-12'));
    expect(getByTestId('draws-8').props.accessibilityState.selected).toBe(false);
    expect(getByTestId('match-count')).toHaveTextContent(`${count({ maxDraws: 12 })} of ${TOTAL}`);
  });
});

describe('filterFromParams', () => {
  it('reads deep-link params and drops unknown values', () => {
    expect(filterFromParams({ cragId: 'cantabaco', band: 'intermediate' })).toEqual({
      cragIds: ['cantabaco'],
      bands: ['intermediate'],
    });
    expect(filterFromParams({ cragId: 'nowhere,poog', band: 'hard', multi: '1', tick: 'sent', maxDraws: '10' })).toEqual({
      cragIds: ['poog'],
      multiPitchOnly: true,
      tickStatus: 'sent',
      maxDraws: 10,
    });
  });
});

describe('RouteListRow', () => {
  const roped = ALL_ROUTES.find((r) => r.ropeWarning);
  const plain = ALL_ROUTES.find((r) => !r.ropeWarning);
  if (!roped || !plain) throw new Error('fixture routes missing');

  it('always shows the rope warning as its own tag, never inside the clipped meta line', async () => {
    const longPlace = 'A very long crag name · and an even longer sector name that will be cut off';
    const { getByTestId, queryByTestId } = await render(
      <Harness>
        <RouteListRow route={roped} place={longPlace} tickState="sent" onPress={jest.fn()} />
        <RouteListRow route={plain} place="Poog · Main" tickState="none" onPress={jest.fn()} />
      </Harness>,
    );

    expect(getByTestId(`rope-tag-${roped.id}`)).toHaveTextContent('Rope');
    expect(getByTestId(`route-row-${roped.id}`).props.accessibilityLabel).toContain('rope warning');
    expect(queryByTestId(`rope-tag-${plain.id}`)).toBeNull();
    expect(getByTestId(`route-row-${plain.id}`).props.accessibilityLabel).not.toContain('rope');
  });
});

describe('Routes screen', () => {
  beforeEach(() => {
    mockRouter.push.mockClear();
    mockSearchParams.current = {};
  });

  it('opens pre-filtered from params, easiest first, and opens the route sheet on tap', async () => {
    mockSearchParams.current = { cragId: 'mansorela' };
    const expected = filterRoutes(ALL_ROUTES, { cragIds: ['mansorela'] });
    const { getByTestId, getAllByTestId } = await render(
      <Harness>
        <RoutesScreen />
      </Harness>,
    );

    expect(getByTestId('match-count')).toHaveTextContent(`${expected.length} of ${TOTAL}`);
    // One crag filtered: rows drop the crag name.
    expect(getByTestId('filters-toggle')).toHaveTextContent('Filters · 1');

    const rows = getAllByTestId(/^route-row-/);
    const first = rows[0];
    if (!first) throw new Error('no rows rendered');
    const firstId = String(first.props.testID).replace('route-row-', '');
    expect(first.props.accessibilityLabel).not.toContain('Mansorela');
    const graded = expected.filter((r) => r.gradeSortIndex != null);
    const easiest = Math.min(...graded.map((r) => r.gradeSortIndex ?? Infinity));
    expect(ALL_ROUTES.find((r) => r.id === firstId)?.gradeSortIndex).toBe(easiest);

    await fireEvent.press(getByTestId(`quick-log-${firstId}`));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/log/[routeId]', params: { routeId: firstId } });

    await fireEvent.press(first);
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/route/[routeId]', params: { routeId: firstId } });
  });

  it('marks sent routes and filters by tick status', async () => {
    const route = ALL_ROUTES.find((r) => r.cragId === 'poog');
    if (!route) throw new Error('fixture route missing');
    const { getByTestId, getAllByTestId, queryByTestId } = await render(
      <Harness initialTicks={[makeTick({ id: 't1', routeId: route.id })]}>
        <RoutesScreen />
      </Harness>,
    );

    // Search, grade chips and the count sit outside the list, with the full set in a sheet.
    expect(queryByTestId('filters-sheet')).toBeNull();
    expect(getByTestId('route-search')).toBeTruthy();
    expect(getByTestId('band-beginner')).toBeTruthy();

    await fireEvent.press(getByTestId('filters-toggle'));
    await fireEvent.press(getByTestId('tick-sent'));
    expect(getByTestId('match-count')).toHaveTextContent(`1 of ${TOTAL}`);
    expect(getAllByTestId(/^route-row-/)).toHaveLength(1);
    expect(getByTestId(`route-row-${route.id}`).props.accessibilityLabel).toContain('sent');
  });
});

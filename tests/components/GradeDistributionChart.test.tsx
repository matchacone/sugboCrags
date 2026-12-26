import { mockRouter, mockSearchParams } from './mocks';
import React from 'react';
import { Pressable, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { LISTED_ROUTES } from '../../src/lib/route-list';
import RoutesScreen from '../../app/(tabs)/routes';
import { GradeDistributionChart } from '../../src/components/routes/GradeDistributionChart';
import { filterFromParams } from '../../src/components/routes/filterState';
import { ALL_ROUTES, getCrag } from '../../src/data';
import { useTheme } from '../../src/theme/ThemeProvider';
import { Harness } from './harness';

const cantabaco = getCrag('cantabaco')!;
const routes = ALL_ROUTES.filter((route) => route.cragId === cantabaco.id);

function SetYds() {
  const { setGradeSystem } = useTheme();
  return (
    <Pressable testID="set-yds" onPress={() => setGradeSystem('YDS')}>
      <Text>YDS</Text>
    </Pressable>
  );
}

describe('GradeDistributionChart', () => {
  beforeEach(() => {
    mockRouter.push.mockClear();
    mockSearchParams.current = {};
  });

  it('counts one route per source grade and shows the selected grade system', async () => {
    const screen = await render(
      <Harness>
        <SetYds />
        <GradeDistributionChart crag={cantabaco} />
      </Harness>,
    );
    const count = routes.filter((route) => route.gradeFr === '6a+').length;
    const chip = () => screen.getByTestId('grade-distribution-6a+');

    expect(screen.getAllByTestId(/^grade-distribution-/)).toHaveLength(new Set(routes.map((route) => route.gradeFr)).size);
    expect(chip().props.accessibilityLabel).toBe(`6a+, ${count} routes`);
    expect(screen.getAllByTestId(/^grade-distribution-/).at(-1)).toHaveTextContent(/Open/);

    await fireEvent.press(screen.getByTestId('set-yds'));
    expect(chip().props.accessibilityLabel).toBe(`5.10c, ${count} routes`);
    await fireEvent.press(chip());
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/routes',
      params: { cragId: 'cantabaco', gradeFr: '6a+', search: expect.any(String) },
    });
  });

  it('opens the exact crag and grade, removes only the grade and reapplies it on a second tap', async () => {
    const view = () => (
      <Harness>
        <GradeDistributionChart crag={cantabaco} />
        <RoutesScreen />
      </Harness>
    );
    const screen = await render(view());
    const bar = () => screen.getByTestId('grade-distribution-6a+');
    await fireEvent.press(bar());
    const first = mockRouter.push.mock.calls[0]?.[0].params;
    mockSearchParams.current = first;
    await screen.rerender(view());
    const matching = routes.filter((route) => route.gradeFr === '6a+');
    const exactCount = `${matching.length} of ${LISTED_ROUTES.length} routes`;
    expect(screen.getByTestId('match-count')).toHaveTextContent(exactCount);
    expect(screen.getAllByTestId(/^route-row-/).map((row) => row.props.testID).sort()).toEqual(
      matching.map(({ id }) => `route-row-${id}`).sort(),
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Grade: 6a+' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Remove grade 6a+' }));
    expect(screen.queryByTestId('exact-grade')).toBeNull();
    expect(screen.getByTestId('match-count')).toHaveTextContent(`${routes.length} of ${LISTED_ROUTES.length} routes`);

    await fireEvent.press(bar());
    const again = mockRouter.push.mock.calls[1]?.[0].params;
    expect(again.search).not.toBe(first.search);
    mockSearchParams.current = again;
    await screen.rerender(view());
    expect(screen.getByTestId('match-count')).toHaveTextContent(exactCount);

    await fireEvent.press(screen.getByTestId('grade-distribution-Open'));
    mockSearchParams.current = mockRouter.push.mock.calls[2]?.[0].params;
    await screen.rerender(view());
    expect(screen.getByTestId('match-count')).toHaveTextContent(
      `${routes.filter((route) => route.gradeFr === 'Open').length} of ${LISTED_ROUTES.length} routes`,
    );
  });

  it('ignores unknown grade parameters', () => {
    expect(filterFromParams({ cragId: 'cantabaco', gradeFr: '5.10c' })).toEqual({ cragIds: ['cantabaco'] });
  });
});

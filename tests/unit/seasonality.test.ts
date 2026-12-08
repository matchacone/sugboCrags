import { bestMonthsLabel, getSeasonStatus } from '../../src/lib/seasonality';

test('Cantabaco prime Mar–Sep', () => {
  const crag = { bestMonths: [3, 4, 5, 6, 7, 8, 9] as (1|2|3|4|5|6|7|8|9|10|11|12)[] };
  expect(getSeasonStatus(crag, 5)).toBe('prime');
  expect(getSeasonStatus(crag, 10)).toBe('shoulder');
  expect(getSeasonStatus(crag, 12)).toBe('off');
  expect(bestMonthsLabel(crag.bestMonths)).toBe('Mar–Sep');
});

test('wraps around the new year', () => {
  expect(bestMonthsLabel([11, 12, 1, 2, 3])).toBe('Nov–Mar');
  expect(bestMonthsLabel([10, 11, 12, 1, 2])).toBe('Oct–Feb');
});

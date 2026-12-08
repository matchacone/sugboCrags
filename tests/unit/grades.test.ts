import { formatGrade, gradeBand, gradeSortIndex } from '../../src/lib/grades';

test('converts French grades', () => {
  expect(formatGrade('6a', 'FR')).toBe('6a');
  expect(formatGrade('6a', 'YDS')).toMatch(/^5\.10/);
  expect(formatGrade('Open', 'YDS')).toBe('Open');
  expect(formatGrade('zz', 'YDS')).toBe('zz');
});

test('handles Cebu slash grades', () => {
  expect(formatGrade('6b/+', 'YDS')).toBe('5.10d/5.11a');
  expect(gradeSortIndex('6b/+')).toBe(12.5);
});

test('bands', () => {
  expect(gradeBand('4')).toBe('beginner');
  expect(gradeBand('6a+')).toBe('intermediate');
  expect(gradeBand('Open')).toBe('open');
});

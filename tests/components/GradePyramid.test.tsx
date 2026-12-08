import './mocks';
import React from 'react';
import { render } from '@testing-library/react-native';
import { ALL_ROUTES } from '../../src/data';
import { computeGradePyramid } from '../../src/lib/ticks';
import { GradePyramid } from '../../src/components/ticks/GradePyramid';
import { Harness, makeTick } from './harness';

const byGrade = (g: string, n: number) => ALL_ROUTES.filter((r) => r.gradeFr === g && !r.isMultiPitch).slice(0, n);

describe('GradePyramid', () => {
  it('lists grades hardest first with one segment per style, sized by count', async () => {
    const [a, b, c] = byGrade('6a', 3);
    const [hard] = byGrade('7a', 1);
    if (!a || !b || !c || !hard) throw new Error('fixture routes missing');
    const ticks = [
      makeTick({ id: '1', routeId: a.id, style: 'onsight' }),
      makeTick({ id: '2', routeId: b.id, style: 'redpoint' }),
      makeTick({ id: '3', routeId: c.id, style: 'redpoint' }),
      makeTick({ id: '4', routeId: hard.id, style: 'toprope' }),
      makeTick({ id: '5', routeId: hard.id, style: 'project' }),
    ];
    const rows = computeGradePyramid(ticks, new Map(ALL_ROUTES.map((r) => [r.id, r])));
    const { getAllByTestId, getByTestId, queryByTestId, getByText } = await render(
      <Harness>
        <GradePyramid rows={rows} />
      </Harness>,
    );

    expect(getAllByTestId(/^pyramid-row-/).map((n) => n.props.testID)).toEqual(['pyramid-row-7a', 'pyramid-row-6a']);
    expect(getByTestId('pyramid-row-6a').props.accessibilityLabel).toBe('6a: 1 onsight, 2 redpoint');
    expect(getByTestId('pyramid-row-7a').props.accessibilityLabel).toBe('7a: 1 other');

    expect(getByTestId('pyramid-6a-onsight')).toHaveStyle({ flex: 1 });
    expect(getByTestId('pyramid-6a-redpoint')).toHaveStyle({ flex: 2 });
    expect(queryByTestId('pyramid-6a-flash')).toBeNull();
    expect(getByText('Onsight')).toBeTruthy();
  });
});

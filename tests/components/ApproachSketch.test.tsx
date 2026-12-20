import './mocks';
import React from 'react';
import { render } from '@testing-library/react-native';
import { ApproachSketch } from '../../src/components/map/ApproachSketch';
import { CRAGS } from '../../src/data';
import { ThemeProvider } from '../../src/theme/ThemeProvider';

function renderSketch(cragId: string) {
  const crag = CRAGS.find(({ id }) => id === cragId);
  if (!crag) throw new Error(`Unknown test crag: ${cragId}`);
  return render(<ThemeProvider><ApproachSketch crag={crag} /></ThemeProvider>);
}

it('shows the Cantabaco bridge, village trail, and cliff base with the approach time', async () => {
  const view = await renderSketch('cantabaco');

  expect(view.getByRole('header', { name: 'Approach sketch' })).toBeTruthy();
  expect(view.getByText('Not to scale')).toBeTruthy();
  expect(view.getByText("Cross near Ate Yolly's Guesthouse.")).toBeTruthy();
  expect(view.getByText('Village trail')).toBeTruthy();
  expect(view.getByText('Cliff base')).toBeTruthy();
  expect(view.getByText('About 10 min on foot.')).toBeTruthy();
});

it('shows the separate Poog walk from the main areas to Meteor Wall', async () => {
  const view = await renderSketch('poog');

  expect(view.getByText('Not to scale')).toBeTruthy();
  expect(view.getByText('Roadside parking')).toBeTruthy();
  expect(view.getByText('Areas 1–4')).toBeTruthy();
  expect(view.getByText('About 5 min uphill from parking.')).toBeTruthy();
  expect(view.getByText('Meteor Wall')).toBeTruthy();
  expect(view.getByText('12-minute walk west along the ridge trail from Poog Areas 1–4.')).toBeTruthy();
});

it.each(['mansorela', 'danao'])('omits the sketch for %s', async (cragId) => {
  const view = await renderSketch(cragId);

  expect(view.queryByRole('header', { name: 'Approach sketch' })).toBeNull();
});

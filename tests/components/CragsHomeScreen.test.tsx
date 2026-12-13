import { mockRouter } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { PH_MAP } from '../../src/data';
import CragsScreen from '../../app/(tabs)/index';
import { Harness } from './harness';

const screen = () =>
  render(
    <Harness>
      <CragsScreen />
    </Harness>,
  );

describe('Crags Home Screen (Map-First Philippines Explorer)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('opens in Map mode with all 18 regions and no pins before zooming in', async () => {
    const { getByTestId, queryByTestId } = await screen();

    expect(getByTestId('philippines-map-svg')).toBeTruthy();
    for (const r of PH_MAP.regions) {
      expect(getByTestId(`map-region-${r.id}`)).toBeTruthy();
    }
    expect(queryByTestId('region-pin-panel')).toBeNull();
    expect(queryByTestId('map-pin-cantabaco')).toBeNull();
  });

  it('zooms into Central Visayas, shows pins/clusters, filters them, and navigates to routes', async () => {
    const { getByTestId, queryByTestId } = await screen();

    await fireEvent.press(getByTestId('map-region-central-visayas'));

    expect(getByTestId('region-pin-panel')).toBeTruthy();
    // Danao renders distinctly while unconfirmed/coming-soon entries stay off the map.
    expect(getByTestId('map-pin-danao')).toBeTruthy();
    expect(queryByTestId('map-pin-crag-dog-beach')).toBeNull();
    expect(queryByTestId('region-pin-item-ape-bouldering')).toBeNull();

    // Default first pin is Cantabaco; Browse routes navigates to /routes?cragId=cantabaco.
    await fireEvent.press(getByTestId('pin-browse-routes'));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: '/routes',
      params: { cragId: 'cantabaco' },
    });

    // Filter to Gyms only
    await fireEvent.press(getByTestId('region-filter-gyms'));
    expect(queryByTestId('map-pin-danao')).toBeNull();
    expect(getByTestId('region-pin-item-rock-on-cebu')).toBeTruthy();

    // Filter to Crags only
    await fireEvent.press(getByTestId('region-filter-crags'));
    expect(getByTestId('map-pin-danao')).toBeTruthy();
    expect(queryByTestId('region-pin-item-rock-on-cebu')).toBeNull();

    // Zoom out resets to overview and hides pins
    await fireEvent.press(getByTestId('map-zoom-out'));
    expect(queryByTestId('region-pin-panel')).toBeNull();
    expect(queryByTestId('map-pin-danao')).toBeNull();
  });

  it('zooms into NCR and shows Metro Manila indoor gym pins in panel & map', async () => {
    const { getByTestId } = await screen();

    await fireEvent.press(getByTestId('map-region-ncr'));

    expect(getByTestId('region-pin-panel')).toBeTruthy();
    expect(getByTestId('region-pin-item-climb-central-manila')).toBeTruthy();
  });

  it('allows switching directly to another region while zoomed in (no dead zones)', async () => {
    const { getByTestId, getByText } = await screen();

    await fireEvent.press(getByTestId('map-region-central-visayas'));
    expect(getByText('Central Visayas')).toBeTruthy();

    await fireEvent.press(getByTestId('map-region-western-visayas'));
    expect(getByText('Western Visayas')).toBeTruthy();
  });

  it('switches between Map and List mode cleanly', async () => {
    const { getByTestId, queryByTestId } = await screen();

    await fireEvent.press(getByTestId('home-mode-list'));
    expect(getByTestId('crags-list-view')).toBeTruthy();
    expect(getByTestId('crag-card-cantabaco')).toBeTruthy();
    expect(getByTestId('crag-card-poog')).toBeTruthy();
    expect(getByTestId('crag-card-danao')).toBeTruthy();
    expect(getByTestId('crag-card-mansorela')).toBeTruthy();
    expect(queryByTestId('philippines-map-svg')).toBeNull();

    await fireEvent.press(getByTestId('home-mode-map'));
    expect(getByTestId('philippines-map-svg')).toBeTruthy();
    expect(queryByTestId('crags-list-view')).toBeNull();
  });
});

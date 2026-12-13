import { mockRouter } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { withTiming } from 'react-native-reanimated';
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

  it('opens in Map mode with logo, Map/List toggle, all 18 regions, and no pins before zooming in', async () => {
    const { getByTestId, queryByTestId } = await screen();

    expect(getByTestId('brand-mark')).toBeTruthy();
    expect(getByTestId('home-mode-map')).toBeTruthy();
    expect(getByTestId('home-mode-list')).toBeTruthy();
    expect(queryByTestId('grade-system-toggle')).toBeNull();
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

  it('shows OSM road attribution when zoomed in and does not hijack camera on panel resize', async () => {
    const { getByTestId, queryByTestId } = await screen();

    expect(queryByTestId('map-osm-attribution')).toBeNull();
    await fireEvent.press(getByTestId('map-region-central-visayas'));

    expect(getByTestId('map-osm-attribution')).toHaveTextContent('Roads © OpenStreetMap contributors');

    const callsAfterZoom = jest.mocked(withTiming).mock.calls.length;
    expect(callsAfterZoom).toBeGreaterThan(0);

    // Simulating a panel height change (e.g. switching between crag and gym previews)
    // must not re-fire a programmatic camera flight.
    await fireEvent(getByTestId('region-pin-panel'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 358, height: 312 } },
    });
    expect(jest.mocked(withTiming).mock.calls.length).toBe(callsAfterZoom);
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

  it('shows "No region picked yet" in List mode until a region is picked on the map', async () => {
    const { getByTestId, getByText, queryByTestId } = await screen();

    await fireEvent.press(getByTestId('home-mode-list'));
    expect(getByTestId('crags-list-view')).toBeTruthy();
    expect(getByTestId('crags-list-empty')).toBeTruthy();
    expect(getByText('No region picked yet')).toBeTruthy();
    expect(queryByTestId('crag-card-cantabaco')).toBeNull();
    expect(queryByTestId('philippines-map-svg')).toBeNull();

    // Tapping CTA returns to Map mode
    await fireEvent.press(getByTestId('list-open-map'));
    expect(getByTestId('philippines-map-svg')).toBeTruthy();
    expect(queryByTestId('crags-list-view')).toBeNull();
  });

  it('shows crags and gyms for the picked region when switching to List mode', async () => {
    const { getByTestId, queryByTestId } = await screen();

    // Pick Central Visayas on map, then switch to List
    await fireEvent.press(getByTestId('map-region-central-visayas'));
    await fireEvent.press(getByTestId('home-mode-list'));

    expect(getByTestId('crags-list-view')).toBeTruthy();
    expect(queryByTestId('crags-list-empty')).toBeNull();
    expect(getByTestId('list-change-region')).toBeTruthy();
    expect(getByTestId('crag-card-cantabaco')).toBeTruthy();
    expect(getByTestId('crag-card-poog')).toBeTruthy();
    expect(getByTestId('crag-card-danao')).toBeTruthy();
    expect(getByTestId('crag-card-mansorela')).toBeTruthy();
    expect(getByTestId('list-gym-rock-on-cebu')).toBeTruthy();
    expect(queryByTestId('list-gym-climb-central-manila')).toBeNull();

    // Tapping Change region returns to Map mode
    await fireEvent.press(getByTestId('list-change-region'));
    expect(getByTestId('philippines-map-svg')).toBeTruthy();

    // Pick NCR and switch to List
    await fireEvent.press(getByTestId('map-region-ncr'));
    await fireEvent.press(getByTestId('home-mode-list'));

    expect(queryByTestId('crag-card-cantabaco')).toBeNull();
    expect(getByTestId('list-gym-climb-central-manila')).toBeTruthy();
  });
});

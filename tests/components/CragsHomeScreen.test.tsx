import { mockRouter } from './mocks';
import React from 'react';
import { fireEvent, render, within } from '@testing-library/react-native';
import { openURL } from 'expo-linking';
import { withTiming } from 'react-native-reanimated';
import { getCrag, PH_MAP } from '../../src/data';
import CragsScreen from '../../app/(tabs)/explore';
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

  it.each([
    ['mimaropa', 'MIMAROPA', 'el-nido', 2],
    ['cagayan-valley', 'Cagayan Valley', 'nagtipunan-bimmapor', 1],
    ['nir', 'Negros Island Region', 'ilog-crag', 4],
    ['eastern-visayas', 'Eastern Visayas', 'marabut-samar', 4],
  ] as const)('opens off-map listings for %s without adding pins', async (region, name, crag, count) => {
    const view = await screen();
    await fireEvent.press(view.getByTestId(`map-region-${region}`));
    expect(view.getByTestId('place-search-input').props.value).toBe(name);
    expect(view.getByText(/No confirmed map pins/)).toBeTruthy();
    expect(view.getByTestId(`result-crag-${crag}`)).toBeTruthy();
    expect(view.getAllByTestId(/^result-(crag|gym)-/)).toHaveLength(count);
    await fireEvent.press(view.getByTestId('place-search-close'));
    expect(view.queryByTestId('region-pin-panel')).toBeNull();
    await fireEvent.press(view.getByTestId('home-search'));
    expect(view.getByTestId('place-search-input').props.value).toBe('');
  });

  it('browses regions, the list and search without a network request', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    try {
      const view = await screen();
      await fireEvent.press(view.getByTestId('map-region-ncr'));
      await fireEvent.press(view.getByTestId('home-mode-list'));
      expect(view.getByTestId('list-gym-climb-central-manila')).toBeTruthy();
      await fireEvent.press(view.getByTestId('home-search'));
      await fireEvent.changeText(view.getByTestId('place-search-input'), 'Luzon');
      expect(view.getAllByTestId(/^result-crag-/).length).toBeGreaterThan(0);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('keeps the map open when a region has no directory entries', async () => {
    const view = await screen();
    await fireEvent.press(view.getByTestId('map-region-ilocos'));
    expect(view.getByText(/No crags or gyms catalogued in Ilocos Region/)).toBeTruthy();
    expect(view.queryByTestId('place-search')).toBeNull();
  });

  it('keeps the same-region filter but clears it when a pin changes regions', async () => {
    const view = await screen();
    const tap = (id: string) => fireEvent.press(view.getByTestId(id));
    const camera = () => jest.mocked(withTiming).mock.calls.slice(-3).map(([value]) => value);
    await tap('map-region-central-visayas');
    const cebu = camera();
    await tap('region-filter-crags');
    await tap('region-pin-item-danao');
    expect(view.queryByTestId('region-pin-item-rock-on-cebu')).toBeNull();
    await tap('map-pin-gspot-laguindingan');
    expect(view.getByTestId('region-pin-item-gspot-laguindingan').props.accessibilityState.selected).toBe(true);
    expect(view.getByTestId('map-cluster-habagat-metrosports')).toBeTruthy();
    await tap('home-search');
    await tap('place-search-close');
    const restored = camera();
    expect(restored).not.toEqual(cebu);
    await tap('home-mode-list');
    await tap('home-mode-map');
    expect(camera()).toEqual(restored);
    await tap('map-zoom-out');
    await tap('map-region-northern-mindanao');
    expect(camera()).toEqual(restored);
  });

  it('zooms into Central Visayas, shows pins/clusters, filters them, and navigates to routes', async () => {
    const { getByTestId, queryByTestId } = await screen();

    await fireEvent.press(getByTestId('map-region-central-visayas'));

    expect(getByTestId('region-pin-panel')).toBeTruthy();
    // Danao renders distinctly while unconfirmed/coming-soon entries stay off the map.
    expect(getByTestId('map-pin-danao')).toBeTruthy();
    expect(queryByTestId('map-pin-crag-dog-beach')).toBeNull();
    expect(queryByTestId('region-pin-item-ape-bouldering')).toBeNull();

    await fireEvent.press(getByTestId('pin-open-crag'));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/crag/[cragId]', params: { cragId: 'cantabaco' } });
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

  it('opens the same gym details from the pin preview and regional list', async () => {
    const view = await screen();
    const tap = (id: string) => fireEvent.press(view.getByTestId(id));
    await tap('map-region-central-visayas');
    await tap('region-pin-item-rock-on-cebu');
    await tap('gym-info-rock-on-cebu');
    await tap('home-mode-list');
    await tap('gym-info-rock-on-cebu');
    const target = { pathname: '/gym', params: { gymId: 'rock-on-cebu' } };
    expect(mockRouter.push.mock.calls).toEqual([[target], [target]]);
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
    await fireEvent.press(getByTestId('crag-card-poog'));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: '/crag/[cragId]', params: { cragId: 'poog' } });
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

  it('opens directions from full, overview, and gym previews and opens overview crag details from List mode', async () => {
    const view = await screen();

    // Full crag + gym directions from Central Visayas
    await fireEvent.press(view.getByTestId('map-region-central-visayas'));
    await fireEvent.press(view.getByTestId('pin-crag-maps'));
    expect(openURL).toHaveBeenLastCalledWith(
      expect.stringContaining(encodeURIComponent(getCrag('cantabaco')!.coordinates.googleMapsQuery)),
    );

    await fireEvent.press(view.getByTestId('region-pin-item-rock-on-cebu'));
    await fireEvent.press(view.getByTestId('gym-maps-rock-on-cebu'));
    expect(openURL).toHaveBeenLastCalledWith(expect.stringContaining('Rock%20On'));

    // Overview crag preview (Kiokong in Northern Mindanao): access hint + Directions + List card
    await fireEvent.press(view.getByTestId('map-zoom-out'));
    await fireEvent.press(view.getByTestId('map-region-northern-mindanao'));
    await fireEvent.press(view.getByTestId('region-pin-item-kiokong'));
    expect(view.getByText(/White Wall has been off-limits/)).toBeTruthy();
    await fireEvent.press(view.getByTestId('crag-maps-kiokong'));
    expect(openURL).toHaveBeenLastCalledWith(expect.stringContaining('Kiokong'));

    await fireEvent.press(view.getByTestId('home-mode-list'));
    const card = within(view.getByTestId('list-crag-kiokong'));
    expect(card.getByText('Multi-pitch')).toBeTruthy();
    expect(card.queryByText('Multipitch')).toBeNull();
    await fireEvent.press(view.getByTestId('crag-info-kiokong'));
    expect(mockRouter.push).toHaveBeenLastCalledWith({
      pathname: '/crag-overview',
      params: { cragId: 'kiokong' },
    });
  });
});

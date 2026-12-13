import './mocks';
import React from 'react';
import { fireEvent, render, within } from '@testing-library/react-native';
import * as Linking from 'expo-linking';
import { GYMS, PHILIPPINES } from '../../src/data';
import { ISLAND_GROUPS, islandGroupOf } from '../../src/data/regions';
import { GYM_STATUS_LABEL } from '../../src/components/field/GymsList';
import { ALL_GYMS, GYMS_CHECKED, NationwideGyms, groupGymsByIsland } from '../../src/components/field/NationwideGyms';
import { instagramUrl, mapsUrl } from '../../src/components/field/parts';
import { formatDate } from '../../src/components/ticks/dates';
import FieldScreen from '../../app/(tabs)/field';
import { Harness } from './harness';

const groups = groupGymsByIsland(ALL_GYMS);
const show = (ui: React.ReactElement) => render(<Harness>{ui}</Harness>);
type Screen = Awaited<ReturnType<typeof show>>;
const openAll = async ({ getByTestId }: Screen) => {
  for (const g of groups) await fireEvent.press(getByTestId(`gym-group-${g.islandGroup}-toggle`));
};

describe('groupGymsByIsland', () => {
  it('puts every gym from both datasets in exactly one island group, Luzon first', () => {
    expect(groups.map((g) => g.islandGroup)).toEqual(ISLAND_GROUPS);
    const ids = groups.flatMap((g) => g.gyms.map((gym) => gym.id));
    expect([...ids].sort()).toEqual([...GYMS.gyms, ...PHILIPPINES.gyms].map((g) => g.id).sort());
    for (const group of groups) {
      expect(group.gyms.every((g) => islandGroupOf(g.region) === group.islandGroup)).toBe(true);
    }
  });

  it('lists the Cebu gyms in the Visayas without inventing a source confidence', () => {
    const visayas = groups.find((g) => g.islandGroup === 'Visayas')?.gyms ?? [];
    for (const cebu of GYMS.gyms) {
      const listed = visayas.find((g) => g.id === cebu.id);
      expect(listed).toMatchObject({ region: 'Central Visayas', status: cebu.status });
      expect(listed?.confidence).toBeUndefined();
    }
  });

  it('keeps a region together and leaves out empty groups', () => {
    const [base] = PHILIPPINES.gyms;
    if (!base) throw new Error('no nationwide gyms');
    const made = groupGymsByIsland([
      { ...base, id: 'b', name: 'B', region: 'CALABARZON' },
      { ...base, id: 'c', name: 'C', region: 'NCR' },
      { ...base, id: 'a', name: 'A', region: 'CALABARZON' },
    ]);
    expect(made).toHaveLength(1);
    expect(made[0]?.gyms.map((g) => g.id)).toEqual(['c', 'a', 'b']);
  });
});

describe('NationwideGyms', () => {
  beforeEach(() => jest.clearAllMocks());

  it('starts closed, with each group counted', async () => {
    const { getByTestId, queryAllByTestId } = await show(<NationwideGyms />);

    for (const g of groups) {
      const toggle = getByTestId(`gym-group-${g.islandGroup}-toggle`);
      expect(toggle.props.accessibilityState.expanded).toBe(false);
      expect(toggle).toHaveTextContent(`${g.islandGroup} · ${g.gyms.length}`, { exact: false });
    }
    expect(queryAllByTestId(/^gym-detail-/)).toHaveLength(0);
  });

  it('opens and closes one group without touching the others', async () => {
    const { getByTestId, queryByTestId } = await show(<NationwideGyms />);
    const [first, second] = groups;
    const a = first?.gyms[0];
    const b = second?.gyms[0];
    if (!first || !a || !b) throw new Error('need two groups');

    await fireEvent.press(getByTestId(`gym-group-${first.islandGroup}-toggle`));
    expect(getByTestId(`gym-${a.id}`)).toBeTruthy();
    expect(queryByTestId(`gym-${b.id}`)).toBeNull();

    await fireEvent.press(getByTestId(`gym-group-${first.islandGroup}-toggle`));
    expect(queryByTestId(`gym-${a.id}`)).toBeNull();
  });

  it('shows each gym once with its recorded status, city, region and any source confidence', async () => {
    const screen = await show(<NationwideGyms />);
    await openAll(screen);

    expect(screen.getAllByTestId(/^gym-detail-/)).toHaveLength(ALL_GYMS.length);
    for (const g of ALL_GYMS) {
      expect(within(screen.getByTestId(`gym-${g.id}`)).getByText(g.name)).toBeTruthy();
      expect(screen.getByTestId(`gym-status-${g.id}`)).toHaveTextContent(GYM_STATUS_LABEL[g.status]);
      expect(screen.getByTestId(`gym-detail-${g.id}`)).toHaveTextContent(
        [g.city, g.region, ...(g.confidence ? [`Source confidence: ${g.confidence}`] : [])].join(' · ').toUpperCase(),
      );
    }
  });

  it('opens the right Maps, Instagram, website and source links for every gym', async () => {
    const screen = await show(<NationwideGyms />);
    await openAll(screen);

    for (const g of ALL_GYMS) {
      jest.mocked(Linking.openURL).mockClear();
      for (const link of within(screen.getByTestId(`gym-${g.id}`)).getAllByRole('link')) {
        await fireEvent.press(link);
      }
      expect(jest.mocked(Linking.openURL).mock.calls.map(([url]) => url)).toEqual([
        mapsUrl(g.googleMapsQuery),
        ...(g.instagramHandle ? [instagramUrl(g.instagramHandle)] : []),
        ...(g.websiteUrl ? [g.websiteUrl] : []),
        ...g.sources.filter((s) => s.startsWith('http')),
      ]);
      // A source that is not a URL is shown as text.
      for (const note of g.sources.filter((s) => !s.startsWith('http'))) {
        expect(within(screen.getByTestId(`gym-${g.id}`)).getByText(note)).toBeTruthy();
      }
    }
  });
});

describe('Field screen gyms', () => {
  it('shows one closed directory with the last-checked date, and Cebu gyms under Visayas', async () => {
    const { getByTestId, queryByTestId, getByText } = await show(<FieldScreen />);

    expect(getByText(`Checked ${formatDate(GYMS_CHECKED)}`)).toBeTruthy();
    for (const g of ALL_GYMS) expect(queryByTestId(`gym-${g.id}`)).toBeNull();

    await fireEvent.press(getByTestId('gym-group-Visayas-toggle'));
    for (const g of GYMS.gyms) expect(getByTestId(`gym-${g.id}`)).toBeTruthy();
    expect(getByTestId('jump-donate')).toBeTruthy();
  });
});

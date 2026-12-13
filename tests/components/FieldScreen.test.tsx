import './mocks';
import React from 'react';
import { fireEvent, render, within } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { COMMUNITY, GRADE_CHART, GYMS } from '../../src/data';
import { groupContacts } from '../../src/components/field/EmergencyContacts';
import { GYM_STATUS_LABEL } from '../../src/components/field/GymsList';
import FieldScreen from '../../app/(tabs)/field';
import { Harness } from './harness';

const screen = () =>
  render(
    <Harness>
      <FieldScreen />
    </Harness>,
  );

describe('Field screen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('dials every listed emergency number and flags blank ones instead', async () => {
    const { getByTestId, getAllByText } = await screen();
    const withPhone = COMMUNITY.emergencyContacts.filter((c) => c.phone);
    const blank = COMMUNITY.emergencyContacts.filter((c) => !c.phone);
    expect(blank.length).toBeGreaterThan(0);

    for (const c of withPhone) {
      await fireEvent.press(getByTestId(`contact-${c.id}`));
      expect(Linking.openURL).toHaveBeenLastCalledWith(`tel:${c.phone}`);
    }
    expect(Linking.openURL).toHaveBeenCalledTimes(withPhone.length);

    await fireEvent.press(getByTestId('contact-national-911'));
    expect(Linking.openURL).toHaveBeenLastCalledWith('tel:911');

    expect(getAllByText('VERIFY LOCALLY')).toHaveLength(blank.length);
    for (const c of blank) {
      await fireEvent.press(getByTestId(`contact-${c.id}`));
    }
    expect(Linking.openURL).toHaveBeenCalledTimes(withPhone.length + 1);
  });

  it('puts 911 first, then contacts grouped by crag with callable rows before blank ones', async () => {
    const { getAllByTestId, getByText } = await screen();

    const ids = getAllByTestId(/^contact-(?!group-)/).map((n) => String(n.props.testID));
    expect(ids[0]).toBe('contact-national-911');
    expect(ids).toHaveLength(COMMUNITY.emergencyContacts.length + 1);

    const groups = groupContacts(COMMUNITY.emergencyContacts);
    expect(groups.map((g) => g.heading)).toEqual(['Cantabaco · Poog', 'Mansorela', 'Danao Crag', 'All crags']);
    for (const g of groups) {
      expect(getByText(g.heading)).toBeTruthy();
      const firstBlank = g.contacts.findIndex((c) => !c.phone);
      if (firstBlank >= 0) expect(g.contacts.slice(firstBlank).every((c) => !c.phone)).toBe(true);
    }
    expect(ids.slice(1)).toEqual(groups.flatMap((g) => g.contacts.map((c) => `contact-${c.id}`)));

    // Mixed group: numbers first, "verify locally" after.
    const mixed = groupContacts([
      { id: 'x', label: 'X', role: 'r', phone: null, areaScope: ['poog'], category: 'barangay' },
      { id: 'y', label: 'Y', role: 'r', phone: '+639000000000', areaScope: ['poog'], category: 'medical' },
    ]);
    expect(mixed).toHaveLength(1);
    expect(mixed[0]?.heading).toBe('Poog');
    expect(mixed[0]?.contacts.map((c) => c.id)).toEqual(['y', 'x']);
  });

  it('has jump chips for the main sections, and keeps Safety, Ethics and the dedication closed until tapped', async () => {
    const { getByTestId, queryByText, getByText } = await screen();

    for (const id of ['emergency', 'anchors', 'grades', 'getting-there', 'gyms', 'donate']) {
      const chip = getByTestId(`jump-${id}`);
      expect(chip).toBeTruthy();
      await fireEvent.press(chip);
    }

    expect(queryByText(COMMUNITY.safetyFirst.headline)).toBeNull();
    expect(queryByText(COMMUNITY.cragEthics.headline)).toBeNull();
    expect(queryByText(COMMUNITY.dedication.signOff)).toBeNull();

    const toggle = getByTestId('section-safety-toggle');
    expect(toggle.props.accessibilityState.expanded).toBe(false);
    await fireEvent.press(toggle);
    expect(getByTestId('section-safety-toggle').props.accessibilityState.expanded).toBe(true);
    expect(getByText(COMMUNITY.safetyFirst.headline)).toBeTruthy();
  });

  it('switches between Dark and Chalk', async () => {
    const { getByTestId } = await screen();
    expect(getByTestId('theme-canopy-dark').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(getByTestId('theme-overcast-chalk'));
    expect(getByTestId('theme-overcast-chalk').props.accessibilityState.selected).toBe(true);
    expect(getByTestId('theme-canopy-dark').props.accessibilityState.selected).toBe(false);
    await fireEvent.press(getByTestId('theme-canopy-dark'));
  });

  it('renders both anchor schematics', async () => {
    const { getByTestId } = await screen();
    expect(getByTestId('anchor-diagram-maillon')).toBeTruthy();
    expect(getByTestId('anchor-diagram-sling')).toBeTruthy();
  });

  it('converts a French grade and switches the app grade system', async () => {
    const { getByTestId } = await screen();
    const row = GRADE_CHART.rows.find((r) => r.fr === '7a');
    if (!row) throw new Error('7a missing from chart');

    await fireEvent.press(getByTestId('convert-7a'));
    expect(getByTestId('convert-value-YDS')).toHaveTextContent(row.yds);
    expect(getByTestId('convert-value-UIAA')).toHaveTextContent(row.uiaa);
    expect(getByTestId('convert-value-AUS')).toHaveTextContent(row.aus);

    await fireEvent.press(getByTestId('system-YDS'));
    expect(getByTestId('system-YDS').props.accessibilityState.selected).toBe(true);
  });

  it('lists every gym with its status', async () => {
    const { getByTestId } = await screen();
    // Cebu gyms are listed in the Visayas group, which starts closed.
    await fireEvent.press(getByTestId('gym-group-Visayas-toggle'));
    for (const g of GYMS.gyms) {
      expect(within(getByTestId(`gym-${g.id}`)).getByText(g.name)).toBeTruthy();
      expect(getByTestId(`gym-status-${g.id}`)).toHaveTextContent(GYM_STATUS_LABEL[g.status]);
    }
  });

  it('copies each donation account and confirms', async () => {
    const { getByTestId, getByText } = await screen();
    for (const ch of COMMUNITY.donations.channels) {
      await fireEvent.press(getByTestId(`copy-${ch.provider}`));
      expect(Clipboard.setStringAsync).toHaveBeenLastCalledWith(ch.accountIdentifier);
      expect(getByText(`${ch.label} copied`)).toBeTruthy();
    }
  });
});

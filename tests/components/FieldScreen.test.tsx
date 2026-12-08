import './mocks';
import React from 'react';
import { fireEvent, render, within } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { COMMUNITY, GRADE_CHART, GYMS } from '../../src/data';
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

    expect(getAllByText('VERIFY LOCALLY')).toHaveLength(blank.length);
    for (const c of blank) {
      await fireEvent.press(getByTestId(`contact-${c.id}`));
    }
    expect(Linking.openURL).toHaveBeenCalledTimes(withPhone.length);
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

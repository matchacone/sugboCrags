import { mockRouter, mockSearchParams } from './mocks';
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { openURL } from 'expo-linking';
import CragOverviewScreen from '../../app/crag-overview';
import { PHILIPPINES } from '../../src/data';
import { Harness } from './harness';

async function open(cragId: string) {
  mockSearchParams.current = { cragId };
  return render(
    <Harness>
      <CragOverviewScreen />
    </Harness>,
  );
}

beforeEach(() => jest.clearAllMocks());

it('shows full offline details, access notes, Log visit, and Directions for an active overview crag', async () => {
  const crag = PHILIPPINES.crags.find((c) => c.id === 'wawa-montalban')!;
  const view = await open(crag.id);

  expect(view.getByText(crag.name)).toBeTruthy();
  expect(view.getByText(crag.summary)).toBeTruthy();
  expect(view.getByTestId('overview-crag-access')).toHaveTextContent(crag.accessNotes!, { exact: false });
  expect(view.getByText('Sources')).toBeTruthy();
  expect(view.getByText(`Last reviewed ${PHILIPPINES.lastReviewed}`)).toBeTruthy();

  await fireEvent.press(view.getByTestId('overview-crag-log'));
  expect(mockRouter.push).toHaveBeenCalledWith({
    pathname: '/entry/new',
    params: { kind: 'visit', cragId: crag.id },
  });

  await fireEvent.press(view.getByTestId('overview-crag-directions'));
  expect(openURL).toHaveBeenCalledWith(expect.stringContaining(encodeURIComponent(crag.name)));
});

it('shows full caution advisory for unverified/disputed crags', async () => {
  const crag = PHILIPPINES.crags.find((c) => c.id === 'masungi')!;
  const view = await open(crag.id);
  expect(view.getByTestId(`overview-crag-status-${crag.id}`)).toHaveTextContent('Unverified');
  expect(view.getByText('Access advisory')).toBeTruthy();
  expect(view.getByTestId('overview-crag-access')).toHaveTextContent('DENR', { exact: false });
});

it('offers full guide redirect if opened with a full Cebu crag ID', async () => {
  const view = await open('cantabaco');
  await fireEvent.press(view.getByTestId('overview-open-full-guide'));
  expect(mockRouter.replace).toHaveBeenCalledWith({
    pathname: '/crag/[cragId]',
    params: { cragId: 'cantabaco' },
  });
});

it('handles a missing overview crag cleanly', async () => {
  mockRouter.canGoBack.mockReturnValueOnce(false);
  const view = await open('missing');
  expect(view.getByText('This crag is no longer in the directory.')).toBeTruthy();
  await fireEvent.press(view.getByTestId('sheet-close'));
  expect(mockRouter.replace).toHaveBeenCalledWith('/');
});

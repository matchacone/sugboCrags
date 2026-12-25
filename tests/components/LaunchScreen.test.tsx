import './mocks';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as SplashScreen from 'expo-splash-screen';
import { withTiming } from 'react-native-reanimated';
import { LaunchScreen } from '../../src/components/splash/LaunchScreen';

jest.mock('expo-splash-screen', () => ({ hideAsync: jest.fn(() => Promise.resolve()) }));

const advance = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('hides the native splash only once the launch screen is laid out', async () => {
  await render(<LaunchScreen onSettled={jest.fn()} />);
  expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
  await fireEvent(screen.getByTestId('launch-screen'), 'layout');
  expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
});

test('lets the app mount after the line is drawn, then removes itself', async () => {
  const onSettled = jest.fn();
  await render(<LaunchScreen onSettled={onSettled} />);
  expect(onSettled).not.toHaveBeenCalled();
  await advance(300);
  expect(onSettled).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId('launch-screen')).toBeTruthy();
  await advance(800);
  expect(screen.queryByTestId('launch-screen')).toBeNull();
});

test('still opens the app if the animation never finishes', async () => {
  const timing = withTiming as unknown as jest.Mock;
  const original = timing.getMockImplementation();
  timing.mockImplementation((value: number) => value);
  const onSettled = jest.fn();
  await render(<LaunchScreen onSettled={onSettled} />);
  await advance(5900);
  expect(onSettled).not.toHaveBeenCalled();
  await advance(200);
  expect(onSettled).toHaveBeenCalled();
  expect(screen.queryByTestId('launch-screen')).toBeNull();
  timing.mockImplementation(original);
});

import { mockSearchParams } from './mocks';
import React from 'react';
import { ScrollView, processColor } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import SectorScreen from '../../app/crag/[cragId]/[sectorId]';
import { ALL_SECTORS, getSector } from '../../src/data';
import { panels, panelsFor, validateTopos } from '../../src/data/topos';
import { boundPan, routeFocus } from '../../src/components/topo/SectorTopoCanvas';
import { Harness } from './harness';

async function open(sectorId: string) {
  const sector = getSector(sectorId)!;
  mockSearchParams.current = { cragId: sector.cragId, sectorId };
  return render(<Harness><SectorScreen /></Harness>);
}

it('covers the CRCC catalog and rejects missing, foreign and malformed paths', () => {
  expect(validateTopos(ALL_SECTORS)).toEqual([]);
  const covered = ALL_SECTORS.filter((s) => panelsFor(s).length);
  expect(covered).toHaveLength(12);
  expect(covered.flatMap((s) => s.routes)).toHaveLength(148);
  expect(panels).toHaveLength(15);
  const [first, ...rest] = panels;
  const errors = validateTopos(ALL_SECTORS, [{ ...first!, lines: { '999': '0,0 1001,1' } }, ...rest]);
  expect(errors.join(' ')).toMatch(/unknown route/);
  expect(errors.join(' ')).toMatch(/invalid geometry/);
  expect(errors.join(' ')).toMatch(/missing line/);
});

it('selects a line, marks the matching row and allows unambiguous number selection', async () => {
  const view = await open('cantabaco-area-5');
  const route = getSector('cantabaco-area-5')!.routes[0]!;
  await fireEvent.press(view.getByTestId('topo-hit-1'));
  expect(Haptics.selectionAsync).toHaveBeenCalled();
  expect(view.getByTestId('sector-route-' + route.id).props.accessibilityState.selected).toBe(true);
  expect(view.getByTestId('topo-return')).toHaveTextContent(route.name, { exact: false });
  await fireEvent.press(view.getByTestId('topo-return'));
  expect(view.queryByTestId('topo-return')).toBeNull();
  await fireEvent.press(view.getByTestId('topo-number-30'));
  expect(view.queryByTestId('topo-return')).toBeNull();
  expect(view.getByTestId('topo-number-30').props.accessibilityState.selected).toBe(true);
  expect(view.getByTestId('sector-route-' + route.id).props.accessibilityState.selected).toBe(false);
});

it('highlights the tapped line in safety orange, dims the others to 0.16 and scrolls to its row', async () => {
  const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
  try {
    const view = await open('cantabaco-area-5');
    const route = getSector('cantabaco-area-5')!.routes[0]!;
    await fireEvent(view.getByTestId('sector-route-' + route.id), 'layout', { nativeEvent: { layout: { x: 0, y: 640, width: 320, height: 90 } } });
    const stroke = (id: string) => view.getByTestId(id).props.stroke.payload >>> 0;
    const paint = (color: string) => (processColor(color) as number) >>> 0;
    expect(stroke('topo-line-1')).toBe(paint('rgba(226, 225, 218, 0.48)'));
    await fireEvent.press(view.getByTestId('topo-hit-1'));
    expect(stroke('topo-line-1')).toBe(paint('#F26A1B'));
    expect(stroke('topo-line-2')).toBe(paint('rgba(226, 225, 218, 0.16)'));
    expect(scrollTo).toHaveBeenCalledWith({ y: 640, animated: true });
    await fireEvent(view.getByTestId('sector-topo'), 'layout', { nativeEvent: { layout: { y: 240 } } });
    await fireEvent.press(view.getByTestId('topo-return'));
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 240, animated: true });
  } finally {
    scrollTo.mockRestore();
  }
});

it.each(['cantabaco-area-1', 'cantabaco-area-2', 'poog-area-1'])('switches panels on %s', async (id) => {
  const view = await open(id);
  for (const p of panelsFor(getSector(id)!)) {
    await fireEvent.press(view.getByTestId('panel-' + p.panel));
    expect(view.getAllByTestId(/^topo-number-/)).toHaveLength(Object.keys(p.lines).length);
  }
});

it('keeps right-to-left numbering when expanded and returns to the selected row', async () => {
  const view = await open('mansorela-main-wall');
  await fireEvent.press(view.getByTestId('topo-expand'));
  expect(view.getAllByTestId(/^topo-number-/)[0]!.props.testID).toBe('topo-number-20');
  await fireEvent.press(view.getByTestId('topo-number-20'));
  await fireEvent.press(view.getByTestId('topo-locate'));
  expect(view.getByTestId('topo-return')).toBeTruthy();
  expect(view.getByTestId('topo-expand')).toBeTruthy();
});

it('flags the unresolved Area 5 extension without suggesting an upper path', async () => {
  const view = await open('cantabaco-area-5');
  await fireEvent.press(view.getByTestId('topo-number-19'));
  expect(view.getByText(/upper branch/i)).toBeTruthy();
});

it('labels Mansorela as 20 ← 1 on its single panel', async () => {
  const view = await open('mansorela-main-wall');
  expect(view.getByText('20 ← 1')).toBeTruthy();
});

it('keeps Danao text-only', async () => {
  const view = await open(ALL_SECTORS.find((s) => s.cragId === 'danao')!.id);
  expect(view.queryByTestId('topo-plot')).toBeNull();
});

it('offers zoom and reset without a pinch gesture', async () => {
  const view = await open('poog-area-2');
  await fireEvent.press(view.getByText('Zoom in'));
  await fireEvent.press(view.getByText('Reset'));
  expect(view.getByText('Zoom in')).toBeTruthy();
});

it('bounds panning to the scaled viewport', () => {
  expect(boundPan(-300, 400, 2)).toBe(-200);
  expect(boundPan(900, 400, 3)).toBe(400);
  expect(boundPan(100, 400, 1)).toBe(0);
});

it('scrolls the route strip to a selected number and clamps at the far end', async () => {
  const scroll = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
  try {
    const view = await open('cantabaco-area-5');
    const strip = view.getByTestId('topo-numbers');
    await fireEvent(strip, 'layout', { nativeEvent: { layout: { width: 320 } } });
    await fireEvent(strip, 'contentSizeChange', 1600, 48);
    const last = view.getByTestId('topo-number-30');
    await fireEvent(last, 'layout', { nativeEvent: { layout: { x: 1536, width: 48 } } });
    await fireEvent.press(last);
    expect(scroll).toHaveBeenCalledWith({ x: 1280, animated: false });
  } finally {
    scroll.mockRestore();
  }
});

it('keeps every mapped route and its variants inside the expanded viewport', () => {
  for (const panel of panels) {
    for (const [number, line] of Object.entries(panel.lines)) {
      for (const [width, height] of [[360, 520], [780, 200]] as const) {
        const units = Math.max(1040 / width, (panel.height + 40) / height);
        const focus = routeFocus(panel, Number(number), width, height);
        expect(focus.scale).toBeGreaterThanOrEqual(1);
        expect(focus.scale).toBeLessThanOrEqual(3);
        const dx = boundPan(focus.x * focus.scale, width, focus.scale);
        const dy = boundPan(focus.y * focus.scale, height, focus.scale);
        const traces = [line, ...(panel.alternatives?.[number] ?? [])];
        for (const trace of traces) {
          for (const pair of trace.trim().split(/\s+/)) {
            const [x, y] = pair.split(',').map(Number);
            expect(Math.abs((x! - 500) * focus.scale / units + dx)).toBeLessThan(width / 2);
            expect(Math.abs((y! - panel.height / 2) * focus.scale / units + dy)).toBeLessThan(height / 2);
          }
        }
      }
    }
  }
});

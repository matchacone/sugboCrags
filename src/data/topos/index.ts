import type { Sector } from '../schema';
import cantabaco from './cantabaco.json';
import poog from './poog.json';
import dense from './dense.json';

export interface TopoPanel {
  sectorId: string;
  panel: string;
  page: number;
  height: number;
  lines: Record<string, string>;
  rock: string[];
  alternatives?: Record<string, string[]>;
  notes?: Record<string, string>;
}

export const panels = [...cantabaco, ...poog, ...dense] as TopoPanel[];
export function panelsFor(sector: Sector) {
  return (sector.topoPanels ?? []).flatMap((name) =>
    panels.filter((p) => p.sectorId === sector.id && p.panel === name));
}

// A route can continue on another panel. Its number must be unique within each panel.
export function validateTopos(sectors: Sector[], source = panels): string[] {
  const errors: string[] = [];
  for (const sector of sectors) {
    const group = source.filter((p) => p.sectorId === sector.id);
    for (const name of sector.topoPanels ?? []) {
      if (group.filter((p) => p.panel === name).length !== 1) errors.push(sector.id + ': expected one ' + name);
    }
    if (!sector.topoPanels?.length) continue;
    for (const route of sector.routes) {
      if (!group.some((p) => p.lines[route.topoNumber])) errors.push(route.id + ': missing line');
    }
  }
  for (const p of source) {
    const sector = sectors.find((s) => s.id === p.sectorId);
    const key = p.sectorId + '/' + p.panel;
    if (!sector?.topoPanels?.some((name) => name === p.panel) || sector.guidebookPage !== p.page) {
      errors.push(key + ': invalid source');
    }
    if (!(p.height > 0) || !Object.keys(p.lines).length) errors.push(key + ': empty panel');
    for (const n of Object.keys(p.lines)) {
      if (!sector?.routes.some((r) => String(r.topoNumber) === n)) errors.push(key + ': unknown route ' + n);
    }
    for (const n of [...Object.keys(p.alternatives ?? {}), ...Object.keys(p.notes ?? {})]) {
      if (!p.lines[n]) errors.push(key + ': annotation without line ' + n);
    }
    const variants = Object.values(p.alternatives ?? {}).flat();
    for (const line of [...p.rock, ...Object.values(p.lines), ...variants]) {
      const points = line.trim().split(/\s+/);
      if (new Set(points).size < 2 || points.some((pair) => {
        const [x, y] = pair.split(',').map(Number);
        return !/^\d+(\.\d+)?,\d+(\.\d+)?$/.test(pair) || x == null || y == null || x > 1000 || y > p.height;
      })) errors.push(key + ': invalid geometry ' + line);
    }
  }
  return errors;
}

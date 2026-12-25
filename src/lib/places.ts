import { CRAG_DIRECTORY, CRAGS, GYMS, PHILIPPINES, type DirectoryCrag } from '../data';
import { islandGroupOf } from '../data/regions';
import type { Gym, RegionalCrag } from '../data/schema';
import { createSearch } from './search';

/** Any catalogued crag or gym, on the map or not (SPEC §5.10). */
export interface Place {
  kind: 'crag' | 'gym';
  id: string;
  name: string;
  /** "Rodriguez · Rizal" */
  where: string;
  region: string;
  names: string[];
  /** Why it is not on the map; undefined for an active crag or open gym. */
  caveat?: string;
  crag?: RegionalCrag;
  gym?: Gym;
}

const CRAG_CAVEAT: Record<DirectoryCrag['status'], string | undefined> = {
  active: undefined,
  unknown: 'Unverified',
  closed: 'Closed',
};
const GYM_CAVEAT: Record<Gym['status'], string | undefined> = {
  open: undefined,
  'coming-soon': 'Coming soon',
  unverified: 'Unverified',
  closed: 'Closed',
};

const regionalById = new Map(PHILIPPINES.crags.map((c) => [c.id, c]));
const fullById = new Map(CRAGS.map((c) => [c.id, c]));

const crags: Place[] = CRAG_DIRECTORY.map((c) => ({
  kind: 'crag',
  id: c.id,
  name: c.name,
  where: [c.municipality, c.province].filter(Boolean).join(' · '),
  region: `${c.region} ${c.islandGroup}`,
  names: [c.name, ...(fullById.get(c.id)?.alternateNames ?? regionalById.get(c.id)?.alternateNames ?? [])],
  caveat: CRAG_CAVEAT[c.status],
  crag: regionalById.get(c.id),
}));

const toGym = (gym: Gym, region: string): Place => ({
  kind: 'gym',
  id: gym.id,
  name: gym.name,
  where: [...new Set([gym.locationSummary, gym.city])].filter(Boolean).join(' · '),
  region,
  names: [gym.name],
  caveat: GYM_CAVEAT[gym.status],
  gym,
});
const gyms: Place[] = [
  ...GYMS.gyms.map((g) => toGym(g, 'Cebu Central Visayas Visayas')),
  ...PHILIPPINES.gyms.map((g) => toGym(g, `${g.region} ${islandGroupOf(g.region)}`)),
];

/** Places on the map come first. */
export const PLACES: readonly Place[] = [...crags, ...gyms].sort((a, b) => Number(!!a.caveat) - Number(!!b.caveat));

export const createPlaceSearch = (places: readonly Place[]) => createSearch(places, (p) => ({
  names: p.names,
  places: [p.where, p.region, p.kind === 'gym' ? p.gym?.address : undefined],
  text: p.kind === 'gym'
    ? ['gym gyms indoor climbing', ...(p.gym?.disciplines ?? [])]
    : ['crag crags outdoor climbing', ...(p.crag?.disciplines ?? fullById.get(p.id)?.disciplines ?? [])],
}));

export const searchPlaces = createPlaceSearch(PLACES);

export const searchCrags = createSearch(CRAG_DIRECTORY, (c) => ({
  names: [c.name, ...(fullById.get(c.id)?.alternateNames ?? regionalById.get(c.id)?.alternateNames ?? [])],
  places: [c.municipality, c.province, c.region, c.islandGroup],
}));

const gymNameById = new Map(gyms.map((g) => [g.id, g.name]));
const cragNameById = new Map(CRAG_DIRECTORY.map((c) => [c.id, c.name]));

export const getGymName = (id?: string): string | undefined => (id ? gymNameById.get(id) : undefined);
export const getCragName = (id?: string): string | undefined => (id ? cragNameById.get(id) : undefined);

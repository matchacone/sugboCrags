import type { IslandGroup, PhRegion } from './schema';

/** Island group of each official PSA region. Order = display order within a group. */
export const REGION_ISLAND_GROUP: Readonly<Record<PhRegion, IslandGroup>> = {
  NCR: 'Luzon',
  'Cordillera Administrative Region': 'Luzon',
  'Ilocos Region': 'Luzon',
  'Cagayan Valley': 'Luzon',
  'Central Luzon': 'Luzon',
  CALABARZON: 'Luzon',
  MIMAROPA: 'Luzon',
  'Bicol Region': 'Luzon',
  'Western Visayas': 'Visayas',
  'Negros Island Region': 'Visayas',
  'Central Visayas': 'Visayas',
  'Eastern Visayas': 'Visayas',
  'Zamboanga Peninsula': 'Mindanao',
  'Northern Mindanao': 'Mindanao',
  'Davao Region': 'Mindanao',
  SOCCSKSARGEN: 'Mindanao',
  Caraga: 'Mindanao',
  BARMM: 'Mindanao',
};

export const ISLAND_GROUPS: readonly IslandGroup[] = ['Luzon', 'Visayas', 'Mindanao'];
export const PH_REGIONS = Object.keys(REGION_ISLAND_GROUP) as PhRegion[];

export const isPhRegion = (v: string): v is PhRegion => Object.hasOwn(REGION_ISLAND_GROUP, v);
export const isIslandGroup = (v: string): v is IslandGroup => (ISLAND_GROUPS as readonly string[]).includes(v);
export const islandGroupOf = (region: PhRegion): IslandGroup => REGION_ISLAND_GROUP[region];

import type { Surface } from './types';

export const DEFAULT_SURFACE_ID = 'kece';

export const SURFACES: readonly Surface[] = [
  {
    id: 'kece',
    name: 'Yeşil Keçe',
    color: '#2f5d3a',
    tint: '#2f5d3a',
    map: null,
    normalMap: 'textures/kece-normal.jpg',
    tileSize: 3,
  },
  {
    id: 'ahsap',
    name: 'Koyu Ahşap',
    color: '#3a2a22',
    tint: '#ffffff',
    map: 'textures/ahsap-color.jpg',
    normalMap: 'textures/ahsap-normal.jpg',
    tileSize: 8,
  },
  {
    id: 'tas',
    name: 'Taş',
    color: '#4e4a42',
    tint: '#ffffff',
    map: 'textures/tas-color.jpg',
    normalMap: 'textures/tas-normal.jpg',
    tileSize: 6,
  },
  {
    id: 'deri',
    name: 'Deri',
    color: '#3d2419',
    tint: '#ffffff',
    map: 'textures/deri-color.jpg',
    normalMap: 'textures/deri-normal.jpg',
    tileSize: 5,
  },
  {
    id: 'parsomen',
    name: 'Parşömen',
    color: '#d6bd88',
    tint: '#e6cf9c',
    map: 'textures/parsomen-color.jpg',
    normalMap: 'textures/parsomen-normal.jpg',
    tileSize: 8,
  },
];

export function findSurface(id: string): Surface {
  return SURFACES.find((s) => s.id === id) ?? SURFACES[0];
}

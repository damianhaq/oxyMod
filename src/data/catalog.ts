import type { CatalogEntry } from '../types/oni';
import { BUILDINGS } from './buildings';
import { PLANTS } from './plants';
import { CRITTERS } from './critters';
import { GEYSERS } from './geysers';

export const BUILTIN_CATALOG: CatalogEntry[] = [
  ...BUILDINGS,
  ...PLANTS,
  ...CRITTERS,
  ...GEYSERS,
];

export const BUILTIN_CATALOG_BY_ID: Record<string, CatalogEntry> = Object.fromEntries(
  BUILTIN_CATALOG.map((item) => [item.id, item])
);

export function getCatalogEntry(
  id: string,
  customCatalog: CatalogEntry[]
): CatalogEntry | undefined {
  return BUILTIN_CATALOG_BY_ID[id] ?? customCatalog.find((c) => c.id === id);
}

export function getAllCatalogEntries(customCatalog: CatalogEntry[]): CatalogEntry[] {
  return [...BUILTIN_CATALOG, ...customCatalog];
}

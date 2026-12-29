import type {
  ActiveScope,
  Asteroid,
  CatalogEntry,
  ColonyEntry,
  ColonySettings,
  ColonyState,
  WhatIfDelta,
  Zone,
} from '../types/oni';

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export type ColonyAction =
  | { type: 'LOAD_STATE'; state: ColonyState }
  | { type: 'SET_SCOPE'; scope: ActiveScope }
  | { type: 'UPDATE_SETTINGS'; patch: Partial<ColonySettings> }
  | { type: 'SET_STOCK'; resourceId: string; baseAmount: number | undefined }
  | { type: 'SET_WHAT_IF'; patch: Partial<WhatIfDelta> }
  | { type: 'RESET_WHAT_IF' }
  | { type: 'ADD_ASTEROID'; name: string; notes?: string }
  | { type: 'RENAME_ASTEROID'; asteroidId: string; name: string }
  | { type: 'DELETE_ASTEROID'; asteroidId: string }
  | { type: 'ADD_ZONE'; zone: Omit<Zone, 'id'> }
  | { type: 'UPDATE_ZONE'; zoneId: string; patch: Partial<Omit<Zone, 'id' | 'asteroidId'>> }
  | { type: 'TOGGLE_ZONE'; zoneId: string }
  | { type: 'DUPLICATE_ZONE'; zoneId: string }
  | { type: 'DELETE_ZONE'; zoneId: string; moveToZoneId?: string }
  | { type: 'ADD_ENTRY'; entry: Omit<ColonyEntry, 'id'> }
  | { type: 'UPDATE_ENTRY'; entryId: string; patch: Partial<ColonyEntry> }
  | { type: 'DELETE_ENTRY'; entryId: string }
  | { type: 'ADD_CUSTOM_CATALOG'; item: CatalogEntry }
  | { type: 'UPDATE_CUSTOM_CATALOG'; item: CatalogEntry }
  | { type: 'DELETE_CUSTOM_CATALOG'; catalogId: string };

export function colonyReducer(state: ColonyState, action: ColonyAction): ColonyState {
  switch (action.type) {
    case 'LOAD_STATE':
      return action.state;

    case 'SET_SCOPE':
      return { ...state, scope: action.scope };

    case 'UPDATE_SETTINGS':
      return {
        ...state,
        settings: {
          ...state.settings,
          ...action.patch,
        },
      };

    case 'SET_STOCK': {
      const nextStocks = { ...state.stocks };
      if (action.baseAmount === undefined || Number.isNaN(action.baseAmount) || action.baseAmount < 0) {
        delete nextStocks[action.resourceId];
      } else {
        nextStocks[action.resourceId] = action.baseAmount;
      }
      return { ...state, stocks: nextStocks };
    }

    case 'SET_WHAT_IF':
      return {
        ...state,
        whatIf: {
          ...state.whatIf,
          ...action.patch,
        },
      };

    case 'RESET_WHAT_IF':
      return {
        ...state,
        whatIf: {
          enabled: false,
          extraStandardDupes: 0,
          extraBionicDupes: 0,
          generatorUptimeMultiplier: 1.0,
          farmCountMultiplier: 1.0,
        },
      };

    case 'ADD_ASTEROID': {
      const asteroid: Asteroid = {
        id: makeId('ast'),
        name: action.name.trim() || 'Nowa asteroida',
        notes: action.notes,
      };
      const defaultZone: Zone = {
        id: makeId('zone'),
        asteroidId: asteroid.id,
        name: 'Ogólne / baza',
        tag: 'living',
        color: '#38bdf8',
        enabled: true,
      };
      return {
        ...state,
        asteroids: [...state.asteroids, asteroid],
        zones: [...state.zones, defaultZone],
        scope: { type: 'asteroid', asteroidId: asteroid.id },
      };
    }

    case 'RENAME_ASTEROID':
      return {
        ...state,
        asteroids: state.asteroids.map((a) =>
          a.id === action.asteroidId ? { ...a, name: action.name.trim() || a.name } : a
        ),
      };

    case 'DELETE_ASTEROID': {
      if (state.asteroids.length <= 1) return state;
      const asteroids = state.asteroids.filter((a) => a.id !== action.asteroidId);
      const zones = state.zones.filter((z) => z.asteroidId !== action.asteroidId);
      const entries = state.entries.filter((e) => e.asteroidId !== action.asteroidId);
      const fallbackId = asteroids[0]!.id;
      const scope: ActiveScope =
        state.scope.type !== 'colony' && state.scope.asteroidId === action.asteroidId
          ? { type: 'asteroid', asteroidId: fallbackId }
          : state.scope;
      return { ...state, asteroids, zones, entries, scope };
    }

    case 'ADD_ZONE': {
      const newZone: Zone = {
        ...action.zone,
        id: makeId('zone'),
      };
      return {
        ...state,
        zones: [...state.zones, newZone],
      };
    }

    case 'UPDATE_ZONE':
      return {
        ...state,
        zones: state.zones.map((z) =>
          z.id === action.zoneId ? { ...z, ...action.patch } : z
        ),
      };

    case 'TOGGLE_ZONE':
      return {
        ...state,
        zones: state.zones.map((z) =>
          z.id === action.zoneId ? { ...z, enabled: !z.enabled } : z
        ),
      };

    case 'DUPLICATE_ZONE': {
      const source = state.zones.find((z) => z.id === action.zoneId);
      if (!source) return state;
      const newZoneId = makeId('zone');
      const copyZone: Zone = {
        ...source,
        id: newZoneId,
        name: `${source.name} (kopia)`,
      };
      const copyEntries: ColonyEntry[] = state.entries
        .filter((e) => e.zoneId === source.id)
        .map((e) => ({
          ...e,
          id: makeId('ent'),
          zoneId: newZoneId,
        }));
      return {
        ...state,
        zones: [...state.zones, copyZone],
        entries: [...state.entries, ...copyEntries],
      };
    }

    case 'DELETE_ZONE': {
      const target = state.zones.find((z) => z.id === action.zoneId);
      if (!target) return state;
      const sameAstZones = state.zones.filter((z) => z.asteroidId === target.asteroidId);
      if (sameAstZones.length <= 1) return state; // zostaw min. 1 obszar na asteroidę

      const nextZones = state.zones.filter((z) => z.id !== action.zoneId);
      let nextEntries: ColonyEntry[];
      if (action.moveToZoneId && nextZones.some((z) => z.id === action.moveToZoneId)) {
        nextEntries = state.entries.map((e) =>
          e.zoneId === action.zoneId ? { ...e, zoneId: action.moveToZoneId! } : e
        );
      } else {
        nextEntries = state.entries.filter((e) => e.zoneId !== action.zoneId);
      }

      let nextScope = state.scope;
      if (nextScope.type === 'zones') {
        const remaining = nextScope.zoneIds.filter((id) => id !== action.zoneId);
        nextScope =
          remaining.length > 0
            ? { ...nextScope, zoneIds: remaining }
            : { type: 'asteroid', asteroidId: nextScope.asteroidId };
      }
      return { ...state, zones: nextZones, entries: nextEntries, scope: nextScope };
    }

    case 'ADD_ENTRY': {
      const entry: ColonyEntry = {
        ...action.entry,
        id: makeId('ent'),
      };
      return {
        ...state,
        entries: [...state.entries, entry],
      };
    }

    case 'UPDATE_ENTRY':
      return {
        ...state,
        entries: state.entries.map((e) =>
          e.id === action.entryId ? { ...e, ...action.patch } : e
        ),
      };

    case 'DELETE_ENTRY':
      return {
        ...state,
        entries: state.entries.filter((e) => e.id !== action.entryId),
      };

    case 'ADD_CUSTOM_CATALOG':
      return {
        ...state,
        customCatalog: [...state.customCatalog, action.item],
      };

    case 'UPDATE_CUSTOM_CATALOG':
      return {
        ...state,
        customCatalog: state.customCatalog.map((c) =>
          c.id === action.item.id ? action.item : c
        ),
      };

    case 'DELETE_CUSTOM_CATALOG':
      return {
        ...state,
        customCatalog: state.customCatalog.filter((c) => c.id !== action.catalogId),
        entries: state.entries.filter((e) => e.catalogId !== action.catalogId),
      };

    default:
      return state;
  }
}

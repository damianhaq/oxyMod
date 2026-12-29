import type {
  ActiveScope,
  Asteroid,
  CatalogEntry,
  ColonyEntry,
  ColonySettings,
  ColonyState,
  WhatIfDelta,
  Zone,
  ZoneConnection,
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
  | { type: 'MOVE_ZONE'; zoneId: string; x: number; y: number }
  | { type: 'SET_ZONE_POSITIONS'; positions: Record<string, { x: number; y: number }> }
  | { type: 'TOGGLE_ZONE'; zoneId: string }
  | { type: 'DUPLICATE_ZONE'; zoneId: string }
  | { type: 'DELETE_ZONE'; zoneId: string; moveToZoneId?: string }
  | { type: 'ADD_CONNECTION'; connection: Omit<ZoneConnection, 'id'> }
  | { type: 'ADD_CONNECTIONS_BATCH'; connections: Array<Omit<ZoneConnection, 'id'>> }
  | {
      type: 'UPDATE_CONNECTION';
      connectionId: string;
      patch: Partial<Omit<ZoneConnection, 'id' | 'asteroidId'>>;
    }
  | { type: 'DELETE_CONNECTION'; connectionId: string }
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
      return {
        ...state,
        asteroids: [...state.asteroids, asteroid],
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
      const connections = state.connections.filter((c) => c.asteroidId !== action.asteroidId);
      const entries = state.entries.filter((e) => e.asteroidId !== action.asteroidId);
      const fallbackId = asteroids[0]!.id;
      const scope: ActiveScope =
        state.scope.type !== 'colony' && state.scope.asteroidId === action.asteroidId
          ? { type: 'asteroid', asteroidId: fallbackId }
          : state.scope;
      return { ...state, asteroids, zones, connections, entries, scope };
    }

    case 'ADD_ZONE': {
      const astZones = state.zones.filter((z) => z.asteroidId === action.zone.asteroidId);
      const col = astZones.length % 3;
      const row = Math.floor(astZones.length / 3);
      const newZone: Zone = {
        ...action.zone,
        id: makeId('zone'),
        x: action.zone.x ?? 70 + col * 410,
        y: action.zone.y ?? 70 + row * 250,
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

    case 'MOVE_ZONE':
      return {
        ...state,
        zones: state.zones.map((z) =>
          z.id === action.zoneId
            ? { ...z, x: Math.max(0, Math.round(action.x)), y: Math.max(0, Math.round(action.y)) }
            : z
        ),
      };

    case 'SET_ZONE_POSITIONS':
      return {
        ...state,
        zones: state.zones.map((z) => {
          const pos = action.positions[z.id];
          return pos ? { ...z, x: Math.round(pos.x), y: Math.round(pos.y) } : z;
        }),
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
        x: (source.x ?? 80) + 40,
        y: (source.y ?? 80) + 40,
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

      const nextZones = state.zones.filter((z) => z.id !== action.zoneId);
      const nextConnections = state.connections.filter(
        (c) => c.fromZoneId !== action.zoneId && c.toZoneId !== action.zoneId
      );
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
      return {
        ...state,
        zones: nextZones,
        connections: nextConnections,
        entries: nextEntries,
        scope: nextScope,
      };
    }

    case 'ADD_CONNECTION': {
      if (action.connection.fromZoneId === action.connection.toZoneId) return state;
      const duplicate = state.connections.some(
        (c) =>
          c.fromZoneId === action.connection.fromZoneId &&
          c.toZoneId === action.connection.toZoneId &&
          c.resourceId === action.connection.resourceId
      );
      if (duplicate) return state;
      const conn: ZoneConnection = {
        ...action.connection,
        id: makeId('conn'),
      };
      return {
        ...state,
        connections: [...state.connections, conn],
      };
    }

    case 'ADD_CONNECTIONS_BATCH': {
      const next = [...state.connections];
      for (const item of action.connections) {
        if (item.fromZoneId === item.toZoneId) continue;
        const exists = next.some(
          (c) =>
            c.fromZoneId === item.fromZoneId &&
            c.toZoneId === item.toZoneId &&
            c.resourceId === item.resourceId
        );
        if (!exists) {
          next.push({ ...item, id: makeId('conn') });
        }
      }
      return { ...state, connections: next };
    }

    case 'UPDATE_CONNECTION':
      return {
        ...state,
        connections: state.connections.map((c) =>
          c.id === action.connectionId ? { ...c, ...action.patch } : c
        ),
      };

    case 'DELETE_CONNECTION':
      return {
        ...state,
        connections: state.connections.filter((c) => c.id !== action.connectionId),
      };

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

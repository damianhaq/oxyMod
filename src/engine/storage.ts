import type { ColonyState, ZoneConnection } from '../types/oni';
import { createEmptyColonyState, DEFAULT_SETTINGS, DEFAULT_WHAT_IF } from '../data/presets';

export const STORAGE_KEY = 'oxymod_colony_state_v2';

export function validateColonyState(input: unknown): ColonyState | null {
  if (!input || typeof input !== 'object') return null;
  const obj = input as Record<string, unknown>;
  if (!Array.isArray(obj.asteroids) || !Array.isArray(obj.zones) || !Array.isArray(obj.entries)) {
    return null;
  }
  if (obj.asteroids.length === 0) return null;

  const firstAst = obj.asteroids[0] as { id?: unknown };
  if (!firstAst || typeof firstAst.id !== 'string') return null;

  const settingsRaw = (obj.settings && typeof obj.settings === 'object'
    ? obj.settings
    : {}) as Partial<ColonyState['settings']>;

  const mergedSettings: ColonyState['settings'] = {
    enabledDlcs: {
      ...DEFAULT_SETTINGS.enabledDlcs,
      ...(settingsRaw.enabledDlcs ?? {}),
    },
    timeUnit: settingsRaw.timeUnit === 'second' ? 'second' : 'cycle',
    nameMode: settingsRaw.nameMode === 'pl' ? 'pl' : 'pl_en',
    difficulty: {
      ...DEFAULT_SETTINGS.difficulty,
      ...(settingsRaw.difficulty ?? {}),
    },
  };

  const scopeRaw = obj.scope as ColonyState['scope'] | undefined;
  const validScope: ColonyState['scope'] =
    scopeRaw && typeof scopeRaw === 'object' && 'type' in scopeRaw
      ? scopeRaw
      : { type: 'asteroid', asteroidId: firstAst.id };

  return {
    version: typeof obj.version === 'number' ? obj.version : 2,
    activePresetId: typeof obj.activePresetId === 'string' ? obj.activePresetId : undefined,
    asteroids: obj.asteroids as ColonyState['asteroids'],
    zones: obj.zones as ColonyState['zones'],
    connections: Array.isArray(obj.connections) ? (obj.connections as ZoneConnection[]) : [],
    entries: obj.entries as ColonyState['entries'],
    customCatalog: Array.isArray(obj.customCatalog)
      ? (obj.customCatalog as ColonyState['customCatalog'])
      : [],
    stocks:
      obj.stocks && typeof obj.stocks === 'object'
        ? (obj.stocks as Record<string, number>)
        : {},
    settings: mergedSettings,
    scope: validScope,
    whatIf: {
      ...DEFAULT_WHAT_IF,
      ...(obj.whatIf && typeof obj.whatIf === 'object' ? obj.whatIf : {}),
    },
  };
}

export function loadColonyState(): ColonyState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyColonyState();
    const parsed = JSON.parse(raw);
    return validateColonyState(parsed) ?? createEmptyColonyState();
  } catch {
    return createEmptyColonyState();
  }
}

export function saveColonyState(state: ColonyState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignoruj np. prywatny tryb / przekroczony limit localStorage
  }
}

export function exportColonyJson(state: ColonyState): string {
  return JSON.stringify(state, null, 2);
}

export function importColonyJson(jsonString: string): { state: ColonyState } | { error: string } {
  try {
    const parsed: unknown = JSON.parse(jsonString);
    const validated = validateColonyState(parsed);
    if (!validated) {
      return { error: 'Plik JSON nie ma poprawnej struktury kolonii oxyMod (brak asteroid, obszarów lub wpisów).' };
    }
    return { state: validated };
  } catch {
    return { error: 'Nie udało się odczytać pliku — niepoprawna składnia JSON.' };
  }
}

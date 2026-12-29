import { describe, expect, it } from 'vitest';
import { exportColonyJson, importColonyJson } from '../engine/storage';
import { createDemoColonyState } from '../data/presets';

describe('serializacja i walidacja JSON', () => {
  it('przechodzi cykl Eksport -> Import z zachowaniem obszarów i zapasów', () => {
    const original = createDemoColonyState();
    const json = exportColonyJson(original);
    const imported = importColonyJson(json);

    expect('state' in imported).toBe(true);
    if ('state' in imported) {
      expect(imported.state.zones.length).toBe(original.zones.length);
      expect(imported.state.entries.length).toBe(original.entries.length);
      expect(imported.state.stocks['slime']).toBe(original.stocks['slime']);
    }
  });

  it('odrzuca błędną składnię i niepoprawną strukturę JSON', () => {
    expect('error' in importColonyJson('{bad json')).toBe(true);
    expect('error' in importColonyJson('{"hello": "world"}')).toBe(true);
  });
});

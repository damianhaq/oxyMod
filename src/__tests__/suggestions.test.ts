import { describe, expect, it } from 'vitest';
import { getSuggestionsForDeficit } from '../engine/suggestions';
import { DEFAULT_SETTINGS } from '../data/presets';

describe('getSuggestionsForDeficit', () => {
  it('podpowiada źródła tlenu respektując włączone DLC', () => {
    const allEnabled = getSuggestionsForDeficit('oxygen', -500, DEFAULT_SETTINGS.enabledDlcs, [], 5);
    expect(allEnabled.some((s) => s.catalogId === 'electrolyzer')).toBe(true);

    const onlyBase = getSuggestionsForDeficit(
      'oxygen',
      -500,
      { ...DEFAULT_SETTINGS.enabledDlcs, aquatic: false, frosty: false },
      [],
      10
    );
    expect(onlyBase.every((s) => s.dlc === 'base')).toBe(true);
  });
});

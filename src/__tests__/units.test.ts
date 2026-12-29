import { describe, expect, it } from 'vitest';
import { formatCyclesRemaining, formatRate, formatWatts } from '../engine/units';

describe('formatowanie jednostek', () => {
  it('przelicza g/s na kg/cykl i t/cykl', () => {
    const kgCycle = formatRate(100, 'mass', 'cycle');
    expect(kgCycle.fullText).toBe('60 kg/cykl');

    const gSec = formatRate(100, 'mass', 'second');
    expect(gSec.fullText).toBe('100 g/s');

    const tCycle = formatRate(5000, 'mass', 'cycle');
    expect(tCycle.fullText).toBe('3 t/cykl');
  });

  it('formatuje moc W / kW oraz czas do wyczerpania', () => {
    expect(formatWatts(600, true)).toBe('+600 W');
    expect(formatWatts(-1500, true)).toBe('-1,5 kW');
    expect(formatCyclesRemaining(7.81)).toBe('7,8 cykli');
    expect(formatCyclesRemaining(45.2)).toBe('45 cykli');
  });
});

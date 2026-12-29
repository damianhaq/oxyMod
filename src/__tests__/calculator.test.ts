import { describe, expect, it } from 'vitest';
import { calculateBalance, getGeyserAverageRatePerSec } from '../engine/calculator';
import { createDemoColonyState, createEmptyColonyState } from '../data/presets';
import { DUPLICANT_DEFAULT_BIONIC, DUPLICANT_DEFAULT_STANDARD } from '../data/duplicants';
import { colonyReducer } from '../state/colonyReducer';

function makeEmptyWithZone() {
  const s = createEmptyColonyState();
  s.zones.push({
    id: 'z_main',
    asteroidId: 'ast_main',
    name: 'Baza',
    tag: 'living',
    color: '#38bdf8',
    enabled: true,
  });
  return s;
}

describe('calculateBalance — fizyka ONI', () => {
  it('nowa pusta kolonia nie zawiera żadnych przykładowych obszarów, wpisów ani połączeń', () => {
    const empty = createEmptyColonyState();
    expect(empty.zones).toHaveLength(0);
    expect(empty.connections).toHaveLength(0);
    expect(empty.entries).toHaveLength(0);
    expect(Object.keys(empty.stocks)).toHaveLength(0);
  });

  it('poprawnie liczy 6 standardowych Duplikantów i 2 Dyfuzory tlenu', () => {
    const state = makeEmptyWithZone();
    const zoneId = state.zones[0]!.id;
    state.entries.push(
      {
        id: 'd1',
        asteroidId: 'ast_main',
        zoneId,
        catalogId: 'duplicant_standard',
        kind: 'duplicant_group',
        count: 6,
        uptimePct: 100,
        enabled: true,
        duplicantConfig: { ...DUPLICANT_DEFAULT_STANDARD, toiletMode: 'none' },
      },
      {
        id: 'o2_1',
        asteroidId: 'ast_main',
        zoneId,
        catalogId: 'oxygen_diffuser',
        kind: 'building',
        count: 2,
        uptimePct: 100,
        enabled: true,
      }
    );

    const res = calculateBalance(state);
    expect(res.resources['oxygen']?.consumedPerSec).toBeCloseTo(600, 3);
    expect(res.resources['oxygen']?.producedPerSec).toBeCloseTo(1000, 3);
    expect(res.resources['oxygen']?.netPerSec).toBeCloseTo(400, 3);
    expect(res.resources['carbon_dioxide']?.producedPerSec).toBeCloseTo(12, 3);
    expect(res.resources['algae']?.consumedPerSec).toBeCloseTo(1100, 3);
    expect(res.resources['calories']?.consumedPerSec).toBeCloseTo(6000 / 600, 3);
  });

  it('poprawnie liczy Bionic Duplicants (0 kcal, Power Banki, Gunk)', () => {
    const state = makeEmptyWithZone();
    const zoneId = state.zones[0]!.id;
    state.entries.push({
      id: 'bio1',
      asteroidId: 'ast_main',
      zoneId,
      catalogId: 'duplicant_bionic',
      kind: 'duplicant_group',
      count: 3,
      uptimePct: 100,
      enabled: true,
      duplicantConfig: { ...DUPLICANT_DEFAULT_BIONIC },
    });

    const res = calculateBalance(state);
    expect(res.bionicDupesCount).toBe(3);
    expect(res.resources['oxygen']?.consumedPerSec).toBeCloseTo(300, 3);
    expect(res.resources['calories']).toBeUndefined();
    expect(res.resources['power_bank']!.consumedPerSec * 600).toBeCloseTo(3, 3);
    // 3 * 80 kg / 3 cykle = 80 kg/cykl = 80_000 / 600 g/s
    expect(res.resources['gunk']!.producedPerSec * 600).toBeCloseTo(80_000, 1);
  });

  it('poprawnie liczy SPOM: Elektrolizer + Generator Wodorowy (obieg lokalny H₂)', () => {
    const state = makeEmptyWithZone();
    const zoneId = state.zones[0]!.id;
    state.entries.push(
      {
        id: 'el',
        asteroidId: 'ast_main',
        zoneId,
        catalogId: 'electrolyzer',
        kind: 'building',
        count: 1,
        uptimePct: 100,
        enabled: true,
      },
      {
        id: 'h2g',
        asteroidId: 'ast_main',
        zoneId,
        catalogId: 'hydrogen_generator',
        kind: 'building',
        count: 1,
        uptimePct: 100,
        enabled: true,
      }
    );

    const res = calculateBalance(state);
    expect(res.resources['oxygen']?.producedPerSec).toBeCloseTo(888, 2);
    expect(res.resources['hydrogen']?.producedPerSec).toBeCloseTo(112, 2);
    expect(res.resources['hydrogen']?.consumedPerSec).toBeCloseTo(100, 2);
    expect(res.resources['hydrogen']?.netPerSec).toBeCloseTo(12, 2);
    expect(res.resources['hydrogen']?.role).toBe('intermediate_same');
    expect(res.resources['hydrogen']?.localLoopPerSec).toBeCloseTo(100, 2);
  });

  it('obsługuje Tune-Up (+50% mocy generatora bez zwiększania spalania paliwa)', () => {
    const state = makeEmptyWithZone();
    const zoneId = state.zones[0]!.id;
    state.entries.push({
      id: 'cg',
      asteroidId: 'ast_main',
      zoneId,
      catalogId: 'coal_generator',
      kind: 'building',
      count: 1,
      uptimePct: 100,
      tuneUp: true,
      enabled: true,
    });
    const res = calculateBalance(state);
    expect(res.resources['power']?.producedPerSec).toBeCloseTo(900, 2);
    expect(res.resources['coal']?.consumedPerSec).toBeCloseTo(1000, 2);
  });

  it('dzika roślina nie zużywa surowców i rośnie 4× wolniej', () => {
    const state = makeEmptyWithZone();
    const zoneId = state.zones[0]!.id;
    state.entries.push({
      id: 'bb',
      asteroidId: 'ast_main',
      zoneId,
      catalogId: 'bristle_blossom',
      kind: 'plant',
      count: 4,
      uptimePct: 100,
      enabled: true,
      domesticated: false,
      growthMultiplier: 1,
    });
    const res = calculateBalance(state);
    expect(res.resources['water']).toBeUndefined();
    // 4 dzikie Bristle Blossom = 1 udomowiona = 1600 / 6 kcal/cykl
    expect(res.resources['bristle_berry_raw']!.producedPerSec * 600).toBeCloseTo(1600 / 6, 2);
  });

  it('dokładnie wylicza średnią wydajność gejzera z erupcją i dormancją', () => {
    const avg = getGeyserAverageRatePerSec({
      id: 'g1',
      asteroidId: 'ast_main',
      zoneId: 'z1',
      catalogId: 'water_geyser',
      kind: 'geyser',
      count: 1,
      uptimePct: 100,
      enabled: true,
      geyserParams: {
        resourceId: 'water',
        eruptionRatePerSec: 5000,
        eruptionActiveSec: 360,
        eruptionTotalSec: 600,
        activeCycles: 50,
        dormancyTotalCycles: 100,
      },
    });
    // 5000 * 0.6 * 0.5 = 1500 g/s
    expect(avg).toBeCloseTo(1500, 3);
  });
});

describe('Obszary (strefy), grupowanie i półprodukty między obszarami', () => {
  it('wykrywa półprodukty między obszarami i obieg lokalny w kolonii demo', () => {
    const state = createDemoColonyState();
    const res = calculateBalance(state);

    // Węgiel z Rancza Hatchy -> Elektrownia
    expect(res.resources['coal']?.role).toBe('intermediate_cross');
    expect(
      res.resources['coal']?.links.some(
        (l) => l.fromZoneId === 'zone_ranch' && l.toZoneId === 'zone_power'
      )
    ).toBe(true);

    // Bristle Berry z Farmy #1 -> Kuchnia
    expect(res.resources['bristle_berry_raw']?.role).toBe('intermediate_cross');
    expect(
      res.resources['bristle_berry_raw']?.links.some(
        (l) => l.fromZoneId === 'zone_farm_1' && l.toZoneId === 'zone_kitchen'
      )
    ).toBe(true);

    // Wodór w SPOM #1 to obieg lokalny
    expect(res.resources['hydrogen']?.role).toBe('intermediate_same');
    expect(res.resources['hydrogen']?.localLoopPerSec).toBeCloseTo(100, 2);

    // Brudna woda trafia do Oczyszczalni z innych obszarów
    expect(res.resources['polluted_water']?.role).toBe('intermediate_cross');
  });

  it('sumuje dokładnie 3 wybrane farmy razem i pozwala wyłączyć jedną strefę', () => {
    const state = createDemoColonyState();
    const farmsRes = calculateBalance(state, {
      type: 'zones',
      asteroidId: 'ast_main',
      zoneIds: ['zone_farm_1', 'zone_farm_2', 'zone_farm_3'],
    });
    const tagRes = calculateBalance(state, {
      type: 'tag',
      asteroidId: 'ast_main',
      tag: 'farms',
    });

    // 18 Bristle Blossom * 20 kg wody/cykl = 360 kg/cykl
    expect(farmsRes.resources['water']!.consumedPerSec * 600).toBeCloseTo(360_000, 1);
    // 12 Mealwood * 10 kg ziemi/cykl = 120 kg/cykl
    expect(farmsRes.resources['dirt']!.consumedPerSec * 600).toBeCloseTo(120_000, 1);
    // 8 Dusk Cap * 4 kg śluzu/cykl = 32 kg/cykl
    expect(farmsRes.resources['slime']!.consumedPerSec * 600).toBeCloseTo(32_000, 1);
    expect(farmsRes.resources['water']!.consumedPerSec).toBeCloseTo(
      tagRes.resources['water']!.consumedPerSec,
      4
    );

    // Wyłączenie Farmy #1 zeruje zużycie wody przez grupę farm
    const toggled = colonyReducer(state, { type: 'TOGGLE_ZONE', zoneId: 'zone_farm_1' });
    const afterToggle = calculateBalance(toggled, {
      type: 'tag',
      asteroidId: 'ast_main',
      tag: 'farms',
    });
    expect(afterToggle.resources['water']).toBeUndefined();
    expect(afterToggle.resources['dirt']!.consumedPerSec * 600).toBeCloseTo(120_000, 1);
  });

  it('duplikuje obszar wraz ze wszystkimi wpisami (np. druga identyczna farma)', () => {
    const state = createDemoColonyState();
    const duplicated = colonyReducer(state, { type: 'DUPLICATE_ZONE', zoneId: 'zone_farm_2' });
    const tagRes = calculateBalance(duplicated, {
      type: 'tag',
      asteroidId: 'ast_main',
      tag: 'farms',
    });
    // 2x Farma #2 (Mealwood) = 240 kg ziemi/cykl
    expect(tagRes.resources['dirt']!.consumedPerSec * 600).toBeCloseTo(240_000, 1);
  });

  it('wylicza czas do wyczerpania zapasu (runway)', () => {
    const state = createDemoColonyState();
    // Śluz: zapas 250 kg, zużycie 32 kg/cykl -> 7.8125 cykli
    const res = calculateBalance(state);
    expect(res.resources['slime']?.cyclesRemaining).toBeCloseTo(250 / 32, 2);
  });
});

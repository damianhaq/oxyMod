import type { ColonySettings, ColonyState, WhatIfDelta } from '../types/oni';
import { DUPLICANT_DEFAULT_BIONIC, DUPLICANT_DEFAULT_STANDARD } from './duplicants';

export const DEFAULT_SETTINGS: ColonySettings = {
  enabledDlcs: {
    base: true,
    spaced_out: true,
    frosty: true,
    bionic: true,
    prehistoric: true,
    aquatic: true,
  },
  timeUnit: 'cycle',
  nameMode: 'pl_en',
  difficulty: {
    preset: 'survival',
    oxygenMultiplier: 1.0,
    foodMultiplier: 1.0,
  },
};

export const DEFAULT_WHAT_IF: WhatIfDelta = {
  enabled: false,
  extraStandardDupes: 0,
  extraBionicDupes: 0,
  generatorUptimeMultiplier: 1.0,
  farmCountMultiplier: 1.0,
};

export interface ColonyPresetMeta {
  id: string;
  namePl: string;
  descriptionPl: string;
  create: () => ColonyState;
}

export function createDemoColonyState(): ColonyState {
  return {
    version: 1,
    activePresetId: 'demo_midgame',
    asteroids: [{ id: 'ast_main', name: 'Główna asteroida', notes: 'Terra / Kolonia główna' }],
    zones: [
      { id: 'zone_living', asteroidId: 'ast_main', name: 'Sektor mieszkalny', tag: 'living', color: '#94a3b8', enabled: true, notes: '10 standardowych + 2 bionicznych Duplikantów' },
      { id: 'zone_farm_1', asteroidId: 'ast_main', name: 'Farma #1 — Bristle Blossom', tag: 'farms', color: '#2dd4bf', enabled: true, notes: 'Hydropo, oświetlenie sufitowe' },
      { id: 'zone_farm_2', asteroidId: 'ast_main', name: 'Farma #2 — Mealwood', tag: 'farms', color: '#22c55e', enabled: true, notes: 'Uprawa ziemna bez wody' },
      { id: 'zone_farm_3', asteroidId: 'ast_main', name: 'Farma #3 — Grzyby (Dusk Cap)', tag: 'farms', color: '#fb7185', enabled: true, notes: 'Pokój CO₂ na dole bazy' },
      { id: 'zone_kitchen', asteroidId: 'ast_main', name: 'Kuchnia', tag: 'kitchen', color: '#10b981', enabled: true, notes: 'Przerób składników z farm na kalorie' },
      { id: 'zone_ranch', asteroidId: 'ast_main', name: 'Ranczo Hatchy', tag: 'ranches', color: '#f59e0b', enabled: true, notes: 'Produkuje węgiel dla elektrowni' },
      { id: 'zone_power', asteroidId: 'ast_main', name: 'Elektrownia i ładowarki', tag: 'power', color: '#eab308', enabled: true, notes: 'Węgiel + ładowanie Eco Power Banków' },
      { id: 'zone_spom', asteroidId: 'ast_main', name: 'SPOM #1 (Tlen)', tag: 'oxygen', color: '#38bdf8', enabled: true, notes: 'Elektrolizer + własny generator H₂ (obieg lokalny)' },
      { id: 'zone_water', asteroidId: 'ast_main', name: 'Oczyszczalnia i gejzery', tag: 'water', color: '#0ea5e9', enabled: true, notes: 'Gejzer wody + Cool Slush + Water Sieve' },
    ],
    entries: [
      // Duplikanci
      {
        id: 'ent_dupes_std',
        asteroidId: 'ast_main',
        zoneId: 'zone_living',
        catalogId: 'duplicant_standard',
        kind: 'duplicant_group',
        label: 'Załoga główna',
        count: 10,
        uptimePct: 100,
        enabled: true,
        duplicantConfig: { ...DUPLICANT_DEFAULT_STANDARD, toiletMode: 'lavatory' },
      },
      {
        id: 'ent_dupes_bio',
        asteroidId: 'ast_main',
        zoneId: 'zone_living',
        catalogId: 'duplicant_bionic',
        kind: 'duplicant_group',
        label: 'Bionicy (Bionic)',
        count: 2,
        uptimePct: 100,
        enabled: true,
        duplicantConfig: { ...DUPLICANT_DEFAULT_BIONIC, bionicPowerBank: 'eco', bionicGearBalmMode: 'apothecary' },
      },

      // Farma #1
      {
        id: 'ent_farm1_bristle',
        asteroidId: 'ast_main',
        zoneId: 'zone_farm_1',
        catalogId: 'bristle_blossom',
        kind: 'plant',
        count: 18,
        uptimePct: 100,
        enabled: true,
        domesticated: true,
        growthMultiplier: 1,
      },
      {
        id: 'ent_farm1_lights',
        asteroidId: 'ast_main',
        zoneId: 'zone_farm_1',
        catalogId: 'ceiling_light',
        kind: 'building',
        count: 3,
        uptimePct: 100,
        enabled: true,
      },

      // Farma #2
      {
        id: 'ent_farm2_meal',
        asteroidId: 'ast_main',
        zoneId: 'zone_farm_2',
        catalogId: 'mealwood',
        kind: 'plant',
        count: 12,
        uptimePct: 100,
        enabled: true,
        domesticated: true,
        growthMultiplier: 1,
      },

      // Farma #3
      {
        id: 'ent_farm3_dusk',
        asteroidId: 'ast_main',
        zoneId: 'zone_farm_3',
        catalogId: 'dusk_cap',
        kind: 'plant',
        count: 8,
        uptimePct: 100,
        enabled: true,
        domesticated: true,
        growthMultiplier: 1,
      },

      // Kuchnia (przetwarza surowce z 3 farm na gotowe kcal)
      {
        id: 'ent_kitchen_gristle',
        asteroidId: 'ast_main',
        zoneId: 'zone_kitchen',
        catalogId: 'electric_grill',
        kind: 'building',
        label: 'Grill — Gristle Berry',
        count: 1,
        uptimePct: 19,
        enabled: true,
        recipeId: 'gristle_berry',
      },
      {
        id: 'ent_kitchen_mushroom',
        asteroidId: 'ast_main',
        zoneId: 'zone_kitchen',
        catalogId: 'electric_grill',
        kind: 'building',
        label: 'Grill — Grzyby',
        count: 1,
        uptimePct: 7,
        enabled: true,
        recipeId: 'fried_mushroom',
      },
      {
        id: 'ent_kitchen_liceloaf',
        asteroidId: 'ast_main',
        zoneId: 'zone_kitchen',
        catalogId: 'microbe_musher',
        kind: 'building',
        label: 'Mikro-mikser — Liceloaf',
        count: 1,
        uptimePct: 13.3,
        enabled: true,
        recipeId: 'liceloaf',
      },

      // Ranczo Hatchy
      {
        id: 'ent_ranch_hatch',
        asteroidId: 'ast_main',
        zoneId: 'zone_ranch',
        catalogId: 'stone_hatch',
        kind: 'critter',
        count: 8,
        uptimePct: 100,
        enabled: true,
        tamed: true,
      },
      {
        id: 'ent_ranch_sweeper',
        asteroidId: 'ast_main',
        zoneId: 'zone_ranch',
        catalogId: 'auto_sweeper',
        kind: 'building',
        count: 1,
        uptimePct: 20,
        enabled: true,
      },

      // Elektrownia i ładowarki
      {
        id: 'ent_power_coal',
        asteroidId: 'ast_main',
        zoneId: 'zone_power',
        catalogId: 'coal_generator',
        kind: 'building',
        count: 2,
        uptimePct: 40,
        enabled: true,
      },
      {
        id: 'ent_power_charger',
        asteroidId: 'ast_main',
        zoneId: 'zone_power',
        catalogId: 'power_bank_charger',
        kind: 'building',
        count: 1,
        uptimePct: 100,
        enabled: true,
      },
      {
        id: 'ent_power_natgas',
        asteroidId: 'ast_main',
        zoneId: 'zone_power',
        catalogId: 'natural_gas_generator',
        kind: 'building',
        count: 1,
        uptimePct: 35,
        enabled: true,
      },

      // SPOM #1 (H2 obieg lokalny!)
      {
        id: 'ent_spom_elec',
        asteroidId: 'ast_main',
        zoneId: 'zone_spom',
        catalogId: 'electrolyzer',
        kind: 'building',
        count: 2,
        uptimePct: 75,
        enabled: true,
      },
      {
        id: 'ent_spom_h2gen',
        asteroidId: 'ast_main',
        zoneId: 'zone_spom',
        catalogId: 'hydrogen_generator',
        kind: 'building',
        count: 1,
        uptimePct: 100,
        enabled: true,
      },
      {
        id: 'ent_spom_pumps',
        asteroidId: 'ast_main',
        zoneId: 'zone_spom',
        catalogId: 'gas_pump',
        kind: 'building',
        count: 2,
        uptimePct: 100,
        enabled: true,
      },

      // Oczyszczalnia i gejzery
      {
        id: 'ent_water_geyser',
        asteroidId: 'ast_main',
        zoneId: 'zone_water',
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
          activeCycles: 60,
          dormancyTotalCycles: 120,
          outputTempC: 95,
        },
      },
      {
        id: 'ent_slush_geyser',
        asteroidId: 'ast_main',
        zoneId: 'zone_water',
        catalogId: 'cool_slush_geyser',
        kind: 'geyser',
        count: 1,
        uptimePct: 100,
        enabled: true,
        geyserParams: {
          resourceId: 'polluted_water',
          eruptionRatePerSec: 3000,
          eruptionActiveSec: 360,
          eruptionTotalSec: 600,
          activeCycles: 60,
          dormancyTotalCycles: 120,
          outputTempC: -10,
        },
      },
      {
        id: 'ent_water_sieve',
        asteroidId: 'ast_main',
        zoneId: 'zone_water',
        catalogId: 'water_sieve',
        kind: 'building',
        count: 1,
        uptimePct: 25,
        enabled: true,
        recipeId: 'sand',
      },
    ],
    customCatalog: [],
    stocks: {
      slime: 250_000, // 250 kg -> ~7.8 cykli!
      sand: 3_000_000, // 3 t -> 20 cykli
      dirt: 18_000_000, // 18 t -> 150 cykli
      raw_mineral: 45_000_000, // 45 t -> 40 cykli
    },
    settings: { ...DEFAULT_SETTINGS },
    scope: { type: 'asteroid', asteroidId: 'ast_main' },
    whatIf: { ...DEFAULT_WHAT_IF },
  };
}

export function createEmptyColonyState(): ColonyState {
  return {
    version: 1,
    activePresetId: 'empty',
    asteroids: [{ id: 'ast_main', name: 'Główna asteroida' }],
    zones: [
      { id: 'zone_general', asteroidId: 'ast_main', name: 'Ogólne / baza', tag: 'living', color: '#38bdf8', enabled: true },
    ],
    entries: [],
    customCatalog: [],
    stocks: {},
    settings: { ...DEFAULT_SETTINGS },
    scope: { type: 'asteroid', asteroidId: 'ast_main' },
    whatIf: { ...DEFAULT_WHAT_IF },
  };
}

export function createEarlyAlgaeColonyState(): ColonyState {
  return {
    version: 1,
    activePresetId: 'early_algae',
    asteroids: [{ id: 'ast_main', name: 'Baza startowa' }],
    zones: [
      { id: 'zone_living', asteroidId: 'ast_main', name: 'Mieszkalny', tag: 'living', color: '#94a3b8', enabled: true },
      { id: 'zone_o2', asteroidId: 'ast_main', name: 'Stacja tlenu (Algi)', tag: 'oxygen', color: '#38bdf8', enabled: true },
      { id: 'zone_farm', asteroidId: 'ast_main', name: 'Farma #1 — Mealwood', tag: 'farms', color: '#22c55e', enabled: true },
      { id: 'zone_power', asteroidId: 'ast_main', name: 'Zasilanie startowe', tag: 'power', color: '#eab308', enabled: true },
    ],
    entries: [
      {
        id: 'early_dupes',
        asteroidId: 'ast_main',
        zoneId: 'zone_living',
        catalogId: 'duplicant_standard',
        kind: 'duplicant_group',
        count: 6,
        uptimePct: 100,
        enabled: true,
        duplicantConfig: { ...DUPLICANT_DEFAULT_STANDARD, toiletMode: 'outhouse' },
      },
      {
        id: 'early_diffuser',
        asteroidId: 'ast_main',
        zoneId: 'zone_o2',
        catalogId: 'oxygen_diffuser',
        kind: 'building',
        count: 2,
        uptimePct: 65,
        enabled: true,
      },
      {
        id: 'early_mealwood',
        asteroidId: 'ast_main',
        zoneId: 'zone_farm',
        catalogId: 'mealwood',
        kind: 'plant',
        count: 30,
        uptimePct: 100,
        enabled: true,
        domesticated: true,
        growthMultiplier: 1,
      },
      {
        id: 'early_manual',
        asteroidId: 'ast_main',
        zoneId: 'zone_power',
        catalogId: 'manual_generator',
        kind: 'building',
        count: 1,
        uptimePct: 50,
        enabled: true,
      },
    ],
    customCatalog: [],
    stocks: {
      algae: 10_000_000, // 10 t
      dirt: 16_000_000, // 16 t
    },
    settings: { ...DEFAULT_SETTINGS },
    scope: { type: 'asteroid', asteroidId: 'ast_main' },
    whatIf: { ...DEFAULT_WHAT_IF },
  };
}

export function createFrostyMultiAsteroidState(): ColonyState {
  return {
    version: 1,
    activePresetId: 'frosty_so',
    asteroids: [
      { id: 'ast_ceres', name: 'Ceres (Frosty)', notes: 'Zimna asteroida startowa' },
      { id: 'ast_oil', name: 'Asteroida ropy (SO!)', notes: 'Punkt wydobywczy i energia' },
    ],
    zones: [
      { id: 'z_c_living', asteroidId: 'ast_ceres', name: 'Sektor mieszkalny Ceres', tag: 'living', color: '#7dd3fc', enabled: true },
      { id: 'z_c_o2', asteroidId: 'ast_ceres', name: 'Farma tlenu — Alveo Vera', tag: 'oxygen', color: '#38bdf8', enabled: true },
      { id: 'z_c_bonbon', asteroidId: 'ast_ceres', name: 'Farma #1 — Bonbon Tree', tag: 'farms', color: '#22c55e', enabled: true },
      { id: 'z_c_seals', asteroidId: 'ast_ceres', name: 'Ranczo Spigot Seal', tag: 'ranches', color: '#f59e0b', enabled: true },
      { id: 'z_c_squash', asteroidId: 'ast_ceres', name: 'Farma #2 — Plume Squash', tag: 'farms', color: '#14b8a6', enabled: true },
      { id: 'z_c_bammoth', asteroidId: 'ast_ceres', name: 'Ranczo Bammothów', tag: 'ranches', color: '#fb923c', enabled: true },
      { id: 'z_o_oil', asteroidId: 'ast_oil', name: 'Szyb i rafineria ropy', tag: 'industry', color: '#eab308', enabled: true },
      { id: 'z_o_power', asteroidId: 'ast_oil', name: 'Elektrownia Petroleum', tag: 'power', color: '#f59e0b', enabled: true },
    ],
    entries: [
      {
        id: 'fr_dupes',
        asteroidId: 'ast_ceres',
        zoneId: 'z_c_living',
        catalogId: 'duplicant_standard',
        kind: 'duplicant_group',
        count: 8,
        uptimePct: 100,
        enabled: true,
        duplicantConfig: { ...DUPLICANT_DEFAULT_STANDARD },
      },
      {
        id: 'fr_alveo',
        asteroidId: 'ast_ceres',
        zoneId: 'z_c_o2',
        catalogId: 'alveo_vera',
        kind: 'plant',
        count: 28,
        uptimePct: 100,
        enabled: true,
        domesticated: true,
      },
      {
        id: 'fr_bonbon',
        asteroidId: 'ast_ceres',
        zoneId: 'z_c_bonbon',
        catalogId: 'bonbon_tree',
        kind: 'plant',
        count: 4,
        uptimePct: 100,
        enabled: true,
        domesticated: true,
      },
      {
        id: 'fr_seals',
        asteroidId: 'ast_ceres',
        zoneId: 'z_c_seals',
        catalogId: 'spigot_seal',
        kind: 'critter',
        count: 8,
        uptimePct: 100,
        enabled: true,
        tamed: true,
      },
      {
        id: 'fr_squash',
        asteroidId: 'ast_ceres',
        zoneId: 'z_c_squash',
        catalogId: 'plume_squash',
        kind: 'plant',
        count: 8,
        uptimePct: 100,
        enabled: true,
        domesticated: true,
      },
      {
        id: 'fr_bammoth',
        asteroidId: 'ast_ceres',
        zoneId: 'z_c_bammoth',
        catalogId: 'bammoth',
        kind: 'critter',
        count: 6,
        uptimePct: 100,
        enabled: true,
        tamed: true,
      },
      {
        id: 'oil_well_1',
        asteroidId: 'ast_oil',
        zoneId: 'z_o_oil',
        catalogId: 'oil_well',
        kind: 'building',
        count: 1,
        uptimePct: 100,
        enabled: true,
      },
      {
        id: 'oil_ref_1',
        asteroidId: 'ast_oil',
        zoneId: 'z_o_oil',
        catalogId: 'oil_refinery',
        kind: 'building',
        count: 1,
        uptimePct: 33,
        enabled: true,
      },
      {
        id: 'oil_gen_1',
        asteroidId: 'ast_oil',
        zoneId: 'z_o_power',
        catalogId: 'petroleum_generator',
        kind: 'building',
        count: 1,
        uptimePct: 75,
        enabled: true,
        recipeId: 'petrol',
      },
    ],
    customCatalog: [],
    stocks: {
      snow: 12_000_000,
      ice: 25_000_000,
    },
    settings: { ...DEFAULT_SETTINGS },
    scope: { type: 'colony' },
    whatIf: { ...DEFAULT_WHAT_IF },
  };
}

export const COLONY_PRESETS: ColonyPresetMeta[] = [
  {
    id: 'demo_midgame',
    namePl: 'Kolonia demo (3 farmy + SPOM + Bionic)',
    descriptionPl: 'Pokazuje 3 osobne farmy, kuchnię, łańcuch Hatchy → Węgiel → Elektrownia, pH₂O → Oczyszczalnia oraz lokalny obieg H₂ w SPOM.',
    create: createDemoColonyState,
  },
  {
    id: 'early_algae',
    namePl: 'Wczesna baza (6 Duplikantów, Algi)',
    descriptionPl: 'Klasyczny start: 6 Duplikantów, 2× Dyfuzor tlenu, farma Mealwood i kołowrotek.',
    create: createEarlyAlgaeColonyState,
  },
  {
    id: 'frosty_so',
    namePl: 'Frosty + Spaced Out! (2 asteroidy)',
    descriptionPl: 'Ceres z Alveo Vera, Bonbon Tree, Spigot Seal, Plume Squash, Bammoth + asteroida ropy.',
    create: createFrostyMultiAsteroidState,
  },
  {
    id: 'empty',
    namePl: 'Pusta kolonia',
    descriptionPl: 'Czysta karta — wprowadź własnych Duplikantów, obszary i budynki.',
    create: createEmptyColonyState,
  },
];

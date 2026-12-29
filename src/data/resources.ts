import type { DlcId, ResourceCategory, ResourceDef, ZoneTag } from '../types/oni';

export const DLC_META: Record<DlcId, { labelPl: string; shortLabel: string; color: string }> = {
  base: { labelPl: 'Podstawka', shortLabel: 'Base', color: '#94a3b8' },
  spaced_out: { labelPl: 'Spaced Out!', shortLabel: 'SO!', color: '#38bdf8' },
  frosty: { labelPl: 'The Frosty Planet Pack', shortLabel: 'Frosty', color: '#7dd3fc' },
  bionic: { labelPl: 'The Bionic Booster Pack', shortLabel: 'Bionic', color: '#fbbf24' },
  prehistoric: { labelPl: 'The Prehistoric Planet Pack', shortLabel: 'Prehistoric', color: '#fb923c' },
  aquatic: { labelPl: 'The Aquatic Planet Pack', shortLabel: 'Aquatic', color: '#2dd4bf' },
};

export const CATEGORY_META: Record<ResourceCategory, { labelPl: string; shortLabel: string; color: string }> = {
  gas: { labelPl: 'Gazy', shortLabel: 'Gazy', color: '#38bdf8' },
  liquid: { labelPl: 'Ciecze', shortLabel: 'Ciecze', color: '#60a5fa' },
  solid: { labelPl: 'Materiały stałe', shortLabel: 'Stałe', color: '#a3a3a3' },
  food: { labelPl: 'Jedzenie i kalorie', shortLabel: 'Jedzenie', color: '#22c55e' },
  power: { labelPl: 'Energia elektryczna', shortLabel: 'Energia', color: '#f59e0b' },
  heat: { labelPl: 'Ciepło (DTU)', shortLabel: 'Ciepło', color: '#fb7185' },
};

export const ZONE_TAG_META: Record<ZoneTag, { labelPl: string; color: string }> = {
  farms: { labelPl: 'Farmy', color: '#22c55e' },
  ranches: { labelPl: 'Rancza', color: '#f59e0b' },
  oxygen: { labelPl: 'Tlen', color: '#38bdf8' },
  power: { labelPl: 'Energia', color: '#eab308' },
  water: { labelPl: 'Woda', color: '#0ea5e9' },
  kitchen: { labelPl: 'Kuchnia', color: '#4ade80' },
  industry: { labelPl: 'Przemysł', color: '#fb923c' },
  living: { labelPl: 'Mieszkalny', color: '#94a3b8' },
  cooling: { labelPl: 'Chłodzenie', color: '#67e8f9' },
  rocket: { labelPl: 'Rakiety', color: '#f87171' },
  custom: { labelPl: 'Własny', color: '#cbd5e1' },
};

export const ZONE_COLOR_PRESETS = [
  '#22c55e',
  '#38bdf8',
  '#f59e0b',
  '#0ea5e9',
  '#fb923c',
  '#14b8a6',
  '#fb7185',
  '#eab308',
  '#94a3b8',
];

export const RESOURCES: ResourceDef[] = [
  // GAZY
  { id: 'oxygen', symbol: 'O₂', namePl: 'Tlen', nameEn: 'Oxygen', category: 'gas', unit: 'mass', color: '#38bdf8' },
  { id: 'polluted_oxygen', symbol: 'PO₂', namePl: 'Zanieczyszczony tlen', nameEn: 'Polluted Oxygen', category: 'gas', unit: 'mass', color: '#a3e635' },
  { id: 'carbon_dioxide', symbol: 'CO₂', namePl: 'Dwutlenek węgla', nameEn: 'Carbon Dioxide', category: 'gas', unit: 'mass', color: '#94a3b8' },
  { id: 'hydrogen', symbol: 'H₂', namePl: 'Wodór', nameEn: 'Hydrogen', category: 'gas', unit: 'mass', color: '#f472b6' },
  { id: 'natural_gas', symbol: 'CH₄', namePl: 'Gaz ziemny', nameEn: 'Natural Gas', category: 'gas', unit: 'mass', color: '#fb923c' },
  { id: 'chlorine', symbol: 'Cl₂', namePl: 'Chlor', nameEn: 'Chlorine Gas', category: 'gas', unit: 'mass', color: '#bef264' },
  { id: 'steam', symbol: 'H₂O(g)', namePl: 'Para wodna', nameEn: 'Steam', category: 'gas', unit: 'mass', color: '#cbd5e1' },
  { id: 'sour_gas', symbol: 'SG', namePl: 'Kwaśny gaz', nameEn: 'Sour Gas', category: 'gas', unit: 'mass', color: '#e879f9' },

  // CIECZE
  { id: 'water', symbol: 'H₂O', namePl: 'Woda', nameEn: 'Water', category: 'liquid', unit: 'mass', color: '#38bdf8' },
  { id: 'polluted_water', symbol: 'pH₂O', namePl: 'Brudna woda', nameEn: 'Polluted Water', category: 'liquid', unit: 'mass', color: '#84cc16' },
  { id: 'salt_water', symbol: 'SW', namePl: 'Słona woda', nameEn: 'Salt Water', category: 'liquid', unit: 'mass', color: '#7dd3fc' },
  { id: 'brine', symbol: 'Br', namePl: 'Solanka', nameEn: 'Brine', category: 'liquid', unit: 'mass', color: '#a5f3fc' },
  { id: 'crude_oil', symbol: 'Oil', namePl: 'Ropa naftowa', nameEn: 'Crude Oil', category: 'liquid', unit: 'mass', color: '#78716c' },
  { id: 'petroleum', symbol: 'Pet', namePl: 'Ropa rafinowana (Petroleum)', nameEn: 'Petroleum', category: 'liquid', unit: 'mass', color: '#f59e0b' },
  { id: 'ethanol', symbol: 'EtOH', namePl: 'Etanol', nameEn: 'Ethanol', category: 'liquid', unit: 'mass', color: '#2dd4bf' },
  { id: 'nectar', symbol: 'Nec', namePl: 'Nektar', nameEn: 'Nectar', category: 'liquid', unit: 'mass', color: '#fcd34d', dlc: 'frosty' },
  { id: 'gunk', symbol: 'Gnk', namePl: 'Szlam maszynowy (Gunk)', nameEn: 'Gunk', category: 'liquid', unit: 'mass', color: '#57534e', dlc: 'bionic' },
  { id: 'resin', symbol: 'Res', namePl: 'Żywica', nameEn: 'Resin', category: 'liquid', unit: 'mass', color: '#d97706', dlc: 'prehistoric' },
  { id: 'sap', symbol: 'Sap', namePl: 'Sok (Sap)', nameEn: 'Sap', category: 'liquid', unit: 'mass', color: '#b45309', dlc: 'spaced_out' },
  { id: 'biodiesel', symbol: 'Bio', namePl: 'Biodiesel', nameEn: 'Biodiesel', category: 'liquid', unit: 'mass', color: '#facc15', dlc: 'prehistoric' },
  { id: 'mercury', symbol: 'Hg', namePl: 'Rtęć', nameEn: 'Mercury', category: 'liquid', unit: 'mass', color: '#cbd5e1', dlc: 'frosty' },
  { id: 'nuclear_waste', symbol: 'NW', namePl: 'Odpady nuklearne', nameEn: 'Nuclear Waste', category: 'liquid', unit: 'mass', color: '#4ade80', dlc: 'spaced_out' },
  { id: 'brackene', symbol: 'Brk', namePl: 'Brackene (mleko)', nameEn: 'Brackene', category: 'liquid', unit: 'mass', color: '#e2e8f0' },

  // MATERIAŁY STAŁE I PALIWA
  { id: 'algae', symbol: 'Alg', namePl: 'Algi', nameEn: 'Algae', category: 'solid', unit: 'mass', color: '#4ade80' },
  { id: 'coal', symbol: 'C', namePl: 'Węgiel', nameEn: 'Coal', category: 'solid', unit: 'mass', color: '#71717a' },
  { id: 'dirt', symbol: 'Drt', namePl: 'Ziemia', nameEn: 'Dirt', category: 'solid', unit: 'mass', color: '#a16207' },
  { id: 'polluted_dirt', symbol: 'pDrt', namePl: 'Brudna ziemia', nameEn: 'Polluted Dirt', category: 'solid', unit: 'mass', color: '#854d0e' },
  { id: 'sand', symbol: 'Snd', namePl: 'Piasek', nameEn: 'Sand', category: 'solid', unit: 'mass', color: '#fde047' },
  { id: 'raw_mineral', symbol: 'Min', namePl: 'Skała / Minerał', nameEn: 'Raw Mineral', category: 'solid', unit: 'mass', color: '#9ca3af' },
  { id: 'slime', symbol: 'Slm', namePl: 'Śluz', nameEn: 'Slime', category: 'solid', unit: 'mass', color: '#84cc16' },
  { id: 'clay', symbol: 'Cly', namePl: 'Glina', nameEn: 'Clay', category: 'solid', unit: 'mass', color: '#c2410c' },
  { id: 'ceramic', symbol: 'Cer', namePl: 'Ceramika', nameEn: 'Ceramic', category: 'solid', unit: 'mass', color: '#f1f5f9' },
  { id: 'salt', symbol: 'NaCl', namePl: 'Sól', nameEn: 'Salt', category: 'solid', unit: 'mass', color: '#e2e8f0' },
  { id: 'rust', symbol: 'FeO', namePl: 'Rdza', nameEn: 'Rust', category: 'solid', unit: 'mass', color: '#b45309' },
  { id: 'phosphorite', symbol: 'Ph', namePl: 'Fosforyt', nameEn: 'Phosphorite', category: 'solid', unit: 'mass', color: '#d6b4fc' },
  { id: 'fertilizer', symbol: 'Frt', namePl: 'Nawóz', nameEn: 'Fertilizer', category: 'solid', unit: 'mass', color: '#a3e635' },
  { id: 'sulfur', symbol: 'S', namePl: 'Siarka', nameEn: 'Sulfur', category: 'solid', unit: 'mass', color: '#eab308', dlc: 'spaced_out' },
  { id: 'sucrose', symbol: 'Suc', namePl: 'Sacharoza', nameEn: 'Sucrose', category: 'solid', unit: 'mass', color: '#f8fafc', dlc: 'spaced_out' },
  { id: 'mud', symbol: 'Mud', namePl: 'Błoto', nameEn: 'Mud', category: 'solid', unit: 'mass', color: '#78350f', dlc: 'spaced_out' },
  { id: 'wood', symbol: 'Wd', namePl: 'Drewno', nameEn: 'Wood', category: 'solid', unit: 'mass', color: '#b45309' },
  { id: 'oxylite', symbol: 'Ox', namePl: 'Oksylit', nameEn: 'Oxylite', category: 'solid', unit: 'mass', color: '#67e8f9' },
  { id: 'bleach_stone', symbol: 'BlS', namePl: 'Kamień wybielający', nameEn: 'Bleach Stone', category: 'solid', unit: 'mass', color: '#d9f99d' },
  { id: 'ice', symbol: 'Ice', namePl: 'Lód', nameEn: 'Ice', category: 'solid', unit: 'mass', color: '#bae6fd' },
  { id: 'snow', symbol: 'Snw', namePl: 'Śnieg', nameEn: 'Snow', category: 'solid', unit: 'mass', color: '#f0f9ff', dlc: 'frosty' },
  { id: 'tallow', symbol: 'Tlw', namePl: 'Łój (Tallow)', nameEn: 'Tallow', category: 'solid', unit: 'mass', color: '#fde68a', dlc: 'frosty' },
  { id: 'peat', symbol: 'Pt', namePl: 'Torf (Peat)', nameEn: 'Peat', category: 'solid', unit: 'mass', color: '#713f12', dlc: 'prehistoric' },
  { id: 'amber', symbol: 'Amb', namePl: 'Bursztyn (Amber)', nameEn: 'Amber', category: 'solid', unit: 'mass', color: '#f59e0b', dlc: 'prehistoric' },
  { id: 'plastic', symbol: 'Pl', namePl: 'Plastik', nameEn: 'Plastic', category: 'solid', unit: 'mass', color: '#86efac' },
  { id: 'rubber', symbol: 'Rbr', namePl: 'Kauczuk / Guma', nameEn: 'Rubber', category: 'solid', unit: 'mass', color: '#14b8a6', dlc: 'aquatic' },
  { id: 'lime', symbol: 'CaO', namePl: 'Wapno (Lime)', nameEn: 'Lime', category: 'solid', unit: 'mass', color: '#e7e5e4' },
  { id: 'refined_carbon', symbol: 'RC', namePl: 'Węgiel oczyszczony', nameEn: 'Refined Carbon', category: 'solid', unit: 'mass', color: '#52525b' },
  { id: 'metal_ore', symbol: 'Ore', namePl: 'Ruda metalu', nameEn: 'Metal Ore', category: 'solid', unit: 'mass', color: '#fb923c' },
  { id: 'refined_metal', symbol: 'Met', namePl: 'Metal rafinowany', nameEn: 'Refined Metal', category: 'solid', unit: 'mass', color: '#cbd5e1' },
  { id: 'steel', symbol: 'Stl', namePl: 'Stal', nameEn: 'Steel', category: 'solid', unit: 'mass', color: '#64748b' },
  { id: 'glass', symbol: 'Gls', namePl: 'Szkło', nameEn: 'Glass', category: 'solid', unit: 'mass', color: '#e0f2fe' },
  { id: 'reed_fiber', symbol: 'Fib', namePl: 'Włókno trzcinowe', nameEn: 'Reed Fiber', category: 'solid', unit: 'count', color: '#d4d4d8' },
  { id: 'power_bank', symbol: 'PB', namePl: 'Power Banki (bioniczne)', nameEn: 'Power Banks', category: 'solid', unit: 'count', color: '#fbbf24', dlc: 'bionic' },
  { id: 'gear_balm', symbol: 'GB', namePl: 'Balsam do trybów (Gear Balm)', nameEn: 'Gear Balm', category: 'solid', unit: 'count', color: '#fcd34d', dlc: 'bionic' },
  { id: 'enriched_uranium', symbol: 'U', namePl: 'Wzbogacony uran', nameEn: 'Enriched Uranium', category: 'solid', unit: 'mass', color: '#22c55e', dlc: 'spaced_out' },
  { id: 'egg_raw', symbol: 'Egg', namePl: 'Surowe jajka', nameEn: 'Raw Egg', category: 'solid', unit: 'mass', color: '#fef08a' },
  { id: 'bammoth_patty', symbol: 'Pat', namePl: 'Mierzwik / Odchody Bammotha', nameEn: 'Bammoth Patty', category: 'solid', unit: 'mass', color: '#a8a29e', dlc: 'frosty' },

  // JEDZENIE I SKŁADNIKI (półprodukty farma -> kuchnia -> kalorie!)
  { id: 'calories', symbol: 'kcal', namePl: 'Kalorie (gotowe jedzenie)', nameEn: 'Calories (Food)', category: 'food', unit: 'kcal', color: '#22c55e' },
  { id: 'bristle_berry_raw', symbol: 'BB', namePl: 'Jagody szczeciniaste (surowe)', nameEn: 'Bristle Berry', category: 'food', unit: 'kcal', color: '#34d399' },
  { id: 'meal_lice_raw', symbol: 'ML', namePl: 'Mączniki (surowe)', nameEn: 'Meal Lice', category: 'food', unit: 'kcal', color: '#86efac' },
  { id: 'mushroom_raw', symbol: 'Msh', namePl: 'Grzyby (surowe)', nameEn: 'Mushroom', category: 'food', unit: 'kcal', color: '#a3e635' },
  { id: 'sleet_wheat_grain', symbol: 'SWG', namePl: 'Ziarno śnieżnej pszenicy', nameEn: 'Sleet Wheat Grain', category: 'food', unit: 'count', color: '#bae6fd' },
  { id: 'pikeapple_raw', symbol: 'PA', namePl: 'Szczupakoszyszka (Pikeapple)', nameEn: 'Pikeapple', category: 'food', unit: 'kcal', color: '#fb923c', dlc: 'frosty' },
  { id: 'plume_squash_raw', symbol: 'PS', namePl: 'Pierzasta dynia (Plume Squash)', nameEn: 'Plume Squash', category: 'food', unit: 'kcal', color: '#fdba74', dlc: 'frosty' },
  { id: 'bog_jelly_raw', symbol: 'BJ', namePl: 'Bagienna galaretka (Bog Jelly)', nameEn: 'Bog Jelly', category: 'food', unit: 'kcal', color: '#6ee7b7', dlc: 'spaced_out' },
  { id: 'grubfruit_raw', symbol: 'GF', namePl: 'Robaczkowy owoc (Grubfruit)', nameEn: 'Grubfruit', category: 'food', unit: 'kcal', color: '#facc15', dlc: 'spaced_out' },
  { id: 'raw_meat', symbol: 'Meat', namePl: 'Surowe mięso', nameEn: 'Meat', category: 'food', unit: 'kcal', color: '#f87171' },
  { id: 'fish_fillet', symbol: 'Fsh', namePl: 'Filet rybny', nameEn: 'Pacu Fillet', category: 'food', unit: 'kcal', color: '#60a5fa' },

  // ENERGIA I CIEPŁO
  { id: 'power', symbol: 'W', namePl: 'Energia elektryczna', nameEn: 'Power', category: 'power', unit: 'power', color: '#f59e0b' },
  { id: 'heat', symbol: 'DTU', namePl: 'Ciepło / Chłodzenie', nameEn: 'Heat (DTU)', category: 'heat', unit: 'heat', color: '#fb7185' },
];

export const RESOURCES_BY_ID: Record<string, ResourceDef> = Object.fromEntries(
  RESOURCES.map((r) => [r.id, r])
);

export function getResourceDef(id: string): ResourceDef {
  return (
    RESOURCES_BY_ID[id] ?? {
      id,
      symbol: id.slice(0, 3).toUpperCase(),
      namePl: id,
      nameEn: id,
      category: 'solid',
      unit: 'mass',
      color: '#94a3b8',
    }
  );
}

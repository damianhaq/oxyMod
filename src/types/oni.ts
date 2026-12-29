export type DlcId =
  | 'base'
  | 'spaced_out'
  | 'frosty'
  | 'bionic'
  | 'prehistoric'
  | 'aquatic';

export type ResourceCategory =
  | 'gas'
  | 'liquid'
  | 'solid'
  | 'food'
  | 'power'
  | 'heat';

export type ResourceUnit = 'mass' | 'kcal' | 'power' | 'heat' | 'count';

export type TimeDisplayUnit = 'cycle' | 'second';
export type NameDisplayMode = 'pl' | 'pl_en';

export type ZoneTag =
  | 'farms'
  | 'ranches'
  | 'oxygen'
  | 'power'
  | 'water'
  | 'kitchen'
  | 'industry'
  | 'living'
  | 'cooling'
  | 'rocket'
  | 'custom';

export type EntryKind =
  | 'building'
  | 'plant'
  | 'critter'
  | 'geyser'
  | 'duplicant_group'
  | 'custom';

export type ResourceFlowRole =
  | 'source'
  | 'sink'
  | 'intermediate_same'
  | 'intermediate_cross';

export interface ResourceDef {
  id: string;
  symbol: string;
  namePl: string;
  nameEn: string;
  category: ResourceCategory;
  unit: ResourceUnit;
  color: string;
  dlc?: DlcId;
}

export interface ResourceFlow {
  resourceId: string;
  /** Bazowa wartość na sekundę (g/s, kcal/s, W, DTU/s, szt./s) */
  ratePerSec: number;
  notePl?: string;
}

export interface RecipeOption {
  id: string;
  namePl: string;
  nameEn: string;
  inputs: ResourceFlow[];
  outputs: ResourceFlow[];
  powerDeltaW?: number;
  heatDeltaDtuPerSec?: number;
}

export interface CatalogEntry {
  id: string;
  kind: 'building' | 'plant' | 'critter' | 'geyser' | 'custom';
  category: string;
  dlc: DlcId;
  namePl: string;
  nameEn: string;
  descriptionPl?: string;
  defaultUptimePct: number;
  inputs: ResourceFlow[];
  outputs: ResourceFlow[];
  recipes?: RecipeOption[];
  /** Dla roślin: długość cyklu wzrostu w trybie udomowionym */
  growthCyclesDomesticated?: number;
  /** Dla roślin: bazowa liczba kcal / szt. na plon */
  harvestYieldPerCycle?: ResourceFlow[];
  /** Czy generator wspiera Tune-Up z Power Control Station (+50% mocy) */
  supportsTuneUp?: boolean;
  /** Dla gejzeru: domyślne wartości z analizy w grze */
  defaultGeyser?: GeyserParams;
  /** Czy liczby pochodzą ze zweryfikowanych kart/wiki (false = przybliżenie lub wpis własny) */
  verified?: boolean;
}

export interface GeyserParams {
  resourceId: string;
  eruptionRatePerSec: number; // g/s
  eruptionActiveSec: number;
  eruptionTotalSec: number;
  activeCycles: number;
  dormancyTotalCycles: number;
  outputTempC?: number;
}

export interface DuplicantTraits {
  mouthBreather?: boolean; // +100 g/s O2
  diversLungs?: boolean; // -25 g/s O2
  bottomlessStomach?: boolean; // +500 kcal/cykl
  flatulent?: boolean; // +10 g/s CH4
}

export interface DuplicantConfig {
  kind: 'standard' | 'bionic';
  traits: DuplicantTraits;
  toiletMode: 'none' | 'lavatory' | 'outhouse';
  bionicPowerBank: 'eco' | 'metal';
  bionicGearBalmMode: 'none' | 'apothecary' | 'lubrication';
}

export interface Zone {
  id: string;
  asteroidId: string;
  name: string;
  tag: ZoneTag;
  color: string;
  enabled: boolean;
  notes?: string;
  /** Pozycja obszaru na interaktywnej planszy przepływów (px) */
  x?: number;
  y?: number;
}

export interface ZoneConnection {
  id: string;
  asteroidId: string;
  fromZoneId: string;
  toZoneId: string;
  resourceId: string;
  /** Opcjonalna ręczna ilość (g/s, kcal/s, W, szt./s). Gdy brak — wyliczane automatycznie z bilansu stref. */
  manualRatePerSec?: number;
  notes?: string;
}

export interface Asteroid {
  id: string;
  name: string;
  notes?: string;
}

export interface ColonyEntry {
  id: string;
  asteroidId: string;
  zoneId: string;
  catalogId: string;
  kind: EntryKind;
  label?: string;
  count: number;
  uptimePct: number;
  enabled: boolean;
  recipeId?: string;
  tuneUp?: boolean;
  /** Rośliny: udomowiona (true) vs dzika (false = x4 wolniejszy wzrost, 0 zużycia) */
  domesticated?: boolean;
  /** Rośliny: mnożnik wzrostu (1.0 normalnie, 1.5 Grubgrub, 2.0 Nawóz mikroelementowy) */
  growthMultiplier?: number;
  /** Zwierzęta: oswojone (true) vs dzikie (false = ~25% metabolizmu) */
  tamed?: boolean;
  /** Gejzery */
  geyserParams?: GeyserParams;
  /** Duplikanci */
  duplicantConfig?: DuplicantConfig;
  notes?: string;
}

export interface DifficultySettings {
  preset: 'no_sweat' | 'survival' | 'hard' | 'custom';
  oxygenMultiplier: number; // default 1.0
  foodMultiplier: number; // default 1.0
}

export interface ColonySettings {
  enabledDlcs: Record<DlcId, boolean>;
  timeUnit: TimeDisplayUnit;
  nameMode: NameDisplayMode;
  difficulty: DifficultySettings;
}

export type ActiveScope =
  | { type: 'colony' }
  | { type: 'asteroid'; asteroidId: string }
  | { type: 'tag'; asteroidId: string; tag: ZoneTag }
  | { type: 'zones'; asteroidId: string; zoneIds: string[] };

export interface WhatIfDelta {
  enabled: boolean;
  extraStandardDupes: number;
  extraBionicDupes: number;
  generatorUptimeMultiplier: number; // np. 1.0 = bez zmian, 1.25 = +25%
  farmCountMultiplier: number; // np. 1.0 = bez zmian
}

export interface ColonyState {
  version: number;
  activePresetId?: string;
  asteroids: Asteroid[];
  zones: Zone[];
  connections: ZoneConnection[];
  entries: ColonyEntry[];
  customCatalog: CatalogEntry[];
  /** Aktualny zapas zasobu w jednostkach bazowych: g, kcal, J, DTU, szt. */
  stocks: Record<string, number>;
  settings: ColonySettings;
  scope: ActiveScope;
  whatIf: WhatIfDelta;
}

export interface FlowContributor {
  entryId: string;
  zoneId: string;
  zoneName: string;
  zoneTag: ZoneTag;
  zoneColor: string;
  asteroidId: string;
  asteroidName: string;
  catalogId: string;
  namePl: string;
  nameEn: string;
  count: number;
  uptimePct: number;
  ratePerSec: number; // zawsze > 0
  sharePct: number;
  notePl?: string;
}

export interface ZoneTransferLink {
  resourceId: string;
  fromZoneId: string;
  fromZoneName: string;
  fromZoneColor: string;
  toZoneId: string;
  toZoneName: string;
  toZoneColor: string;
  ratePerSec: number;
  shareOfProducerPct: number;
  shareOfConsumerPct: number;
}

export interface ResourceFlowSummary {
  resourceId: string;
  producedPerSec: number;
  consumedPerSec: number;
  netPerSec: number;
  throughputPerSec: number;
  localLoopPerSec: number;
  crossTransferPerSec: number;
  selfSufficiencyPct: number;
  role: ResourceFlowRole;
  status: 'surplus' | 'deficit' | 'balanced' | 'unused';
  producers: FlowContributor[];
  consumers: FlowContributor[];
  links: ZoneTransferLink[];
  stockBase?: number;
  cyclesRemaining?: number;
}

export interface ZoneSummary {
  zone: Zone;
  entryCount: number;
  totalEntities: number;
  producedByResource: Record<string, number>;
  consumedByResource: Record<string, number>;
  netByResource: Record<string, number>;
  incomingLinks: ZoneTransferLink[];
  outgoingLinks: ZoneTransferLink[];
  externalInputs: Array<{ resourceId: string; ratePerSec: number }>;
  externalOutputs: Array<{ resourceId: string; ratePerSec: number }>;
  localLoops: Array<{ resourceId: string; ratePerSec: number }>;
  powerNetW: number;
  heatNetDtuPerSec: number;
}

export interface CalculationResult {
  resources: Record<string, ResourceFlowSummary>;
  activeResourceIds: string[];
  deficitIds: string[];
  intermediateIds: string[];
  allLinks: ZoneTransferLink[];
  zoneSummaries: Record<string, ZoneSummary>;
  standardDupesCount: number;
  bionicDupesCount: number;
}

export interface BalanceSuggestion {
  catalogId: string;
  namePl: string;
  nameEn: string;
  kind: CatalogEntry['kind'];
  unitsNeeded: number;
  ratePerUnitPerSec: number;
  dlc: DlcId;
}

export type AppView =
  | 'balance'
  | 'zones'
  | 'flows'
  | 'duplicants'
  | 'buildings'
  | 'bio'
  | 'geysers'
  | 'settings';

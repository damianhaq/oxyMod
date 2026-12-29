import type { DuplicantConfig, DifficultySettings, ResourceFlow } from '../types/oni';
import { CYCLE_SECONDS } from '../engine/units';

export const DUPLICANT_DEFAULT_STANDARD: DuplicantConfig = {
  kind: 'standard',
  traits: {},
  toiletMode: 'lavatory',
  bionicPowerBank: 'eco',
  bionicGearBalmMode: 'apothecary',
};

export const DUPLICANT_DEFAULT_BIONIC: DuplicantConfig = {
  kind: 'bionic',
  traits: {},
  toiletMode: 'none',
  bionicPowerBank: 'eco',
  bionicGearBalmMode: 'apothecary',
};

export const DIFFICULTY_PRESETS: Record<
  Exclude<DifficultySettings['preset'], 'custom'>,
  { labelPl: string; oxygenMultiplier: number; foodMultiplier: number }
> = {
  no_sweat: { labelPl: 'Bez stresu (No Sweat)', oxygenMultiplier: 0.75, foodMultiplier: 0.5 },
  survival: { labelPl: 'Przetrwanie (Standard)', oxygenMultiplier: 1.0, foodMultiplier: 1.0 },
  hard: { labelPl: 'Trudny (Ravenous/Mouth)', oxygenMultiplier: 1.5, foodMultiplier: 1.5 },
};

/**
 * Zwraca przepływy zasobów na 1 Duplikanta (z uwzględnieniem cech, trudności i wariantu bionicznego).
 */
export function getDuplicantFlowsPerUnit(
  config: DuplicantConfig,
  difficulty: DifficultySettings
): { inputs: ResourceFlow[]; outputs: ResourceFlow[] } {
  const inputs: ResourceFlow[] = [];
  const outputs: ResourceFlow[] = [];

  if (config.kind === 'bionic') {
    const o2Base = 100 * difficulty.oxygenMultiplier;
    const o2TraitDelta =
      (config.traits.mouthBreather ? 100 : 0) + (config.traits.diversLungs ? -25 : 0);
    inputs.push({
      resourceId: 'oxygen',
      ratePerSec: Math.max(0, o2Base + o2TraitDelta),
      notePl: 'Zbiornik tlenu bionika',
    });

    // 1 Power Bank na cykl
    inputs.push({
      resourceId: 'power_bank',
      ratePerSec: 1 / CYCLE_SECONDS,
      notePl: config.bionicPowerBank === 'eco' ? 'Eco Power Bank (ładowalny)' : 'Metal Power Bank (zużywalny)',
    });

    // Szlam (Gunk): 80 kg co 3 cykle
    outputs.push({
      resourceId: 'gunk',
      ratePerSec: (80_000 / 3) / CYCLE_SECONDS,
      notePl: '80 kg / 3 cykle',
    });

    if (config.bionicGearBalmMode === 'apothecary') {
      // Balsam z apteki zużywa 1 szt. / 3 cykle (w tym 80 kg gunk + 200 kg wody -> 200 kg pH2O w recepturze)
      inputs.push({
        resourceId: 'gear_balm',
        ratePerSec: (1 / 3) / CYCLE_SECONDS,
        notePl: 'Smarowanie co 3 cykle',
      });
    } else if (config.bionicGearBalmMode === 'lubrication') {
      // Stacja smarowania zużywa sam olej / balsam z zewnętrznego źródła
      inputs.push({
        resourceId: 'gear_balm',
        ratePerSec: (1 / 3) / CYCLE_SECONDS,
        notePl: 'Stacja smarowania co 3 cykle',
      });
    }

    if (config.traits.flatulent) {
      outputs.push({
        resourceId: 'natural_gas',
        ratePerSec: 10,
        notePl: 'Cecha: Flatulent',
      });
    }

    return { inputs, outputs };
  }

  // Standardowy Duplikant
  const o2Base = 100 * difficulty.oxygenMultiplier;
  const o2TraitDelta =
    (config.traits.mouthBreather ? 100 : 0) + (config.traits.diversLungs ? -25 : 0);
  inputs.push({
    resourceId: 'oxygen',
    ratePerSec: Math.max(0, o2Base + o2TraitDelta),
  });

  outputs.push({
    resourceId: 'carbon_dioxide',
    ratePerSec: 2,
    notePl: 'Wydychanie CO₂',
  });

  const kcalBase = 1000 * difficulty.foodMultiplier;
  const kcalDelta = config.traits.bottomlessStomach ? 500 : 0;
  inputs.push({
    resourceId: 'calories',
    ratePerSec: Math.max(0, kcalBase + kcalDelta) / CYCLE_SECONDS,
  });

  if (config.traits.flatulent) {
    outputs.push({
      resourceId: 'natural_gas',
      ratePerSec: 10,
      notePl: 'Cecha: Flatulent',
    });
  }

  if (config.toiletMode === 'lavatory') {
    inputs.push({
      resourceId: 'water',
      ratePerSec: 5_000 / CYCLE_SECONDS,
      notePl: 'Toaleta (Lavatory, ~1 użycie/cykl)',
    });
    outputs.push({
      resourceId: 'polluted_water',
      ratePerSec: 11_700 / CYCLE_SECONDS,
      notePl: 'Toaleta (+6,7 kg nadwyżki/cykl)',
    });
  } else if (config.toiletMode === 'outhouse') {
    inputs.push({
      resourceId: 'dirt',
      ratePerSec: 13_000 / CYCLE_SECONDS,
      notePl: 'Sławojka (Outhouse)',
    });
    outputs.push({
      resourceId: 'polluted_dirt',
      ratePerSec: 19_700 / CYCLE_SECONDS,
      notePl: 'Sławojka (+6,7 kg/cykl)',
    });
  }

  return { inputs, outputs };
}

import type {
  ActiveScope,
  Asteroid,
  CalculationResult,
  CatalogEntry,
  ColonyEntry,
  ColonyState,
  FlowContributor,
  ResourceFlow,
  ResourceFlowRole,
  ResourceFlowSummary,
  Zone,
  ZoneSummary,
  ZoneTransferLink,
} from '../types/oni';
import { getCatalogEntry } from '../data/catalog';
import {
  DUPLICANT_DEFAULT_BIONIC,
  DUPLICANT_DEFAULT_STANDARD,
  getDuplicantFlowsPerUnit,
} from '../data/duplicants';
import { CYCLE_SECONDS } from './units';

const EPS = 1e-6;

export function getGeyserAverageRatePerSec(entry: ColonyEntry): number {
  const p = entry.geyserParams;
  if (!p) return 0;
  if (p.eruptionTotalSec <= 0 || p.dormancyTotalCycles <= 0) return 0;
  const eruptionRatio = Math.max(0, Math.min(1, p.eruptionActiveSec / p.eruptionTotalSec));
  const dormancyRatio = Math.max(0, Math.min(1, p.activeCycles / p.dormancyTotalCycles));
  return Math.max(0, p.eruptionRatePerSec) * eruptionRatio * dormancyRatio;
}

export function resolveEntryFlows(
  entry: ColonyEntry,
  state: ColonyState
): {
  namePl: string;
  nameEn: string;
  inputs: ResourceFlow[];
  outputs: ResourceFlow[];
  effectiveCount: number;
  effectiveUptimePct: number;
} {
  const whatIf = state.whatIf;
  let count = Math.max(0, entry.count);
  let uptimePct = Math.max(0, Math.min(100, entry.uptimePct));

  if (entry.kind === 'duplicant_group') {
    const cfg =
      entry.duplicantConfig ??
      (entry.catalogId === 'duplicant_bionic'
        ? DUPLICANT_DEFAULT_BIONIC
        : DUPLICANT_DEFAULT_STANDARD);
    const { inputs, outputs } = getDuplicantFlowsPerUnit(cfg, state.settings.difficulty);
    return {
      namePl: entry.label?.trim() || (cfg.kind === 'bionic' ? 'Bioniczni Duplikanci' : 'Duplikanci'),
      nameEn: cfg.kind === 'bionic' ? 'Bionic Duplicants' : 'Duplicants',
      inputs: inputs.map((f) => ({ ...f, ratePerSec: f.ratePerSec * count })),
      outputs: outputs.map((f) => ({ ...f, ratePerSec: f.ratePerSec * count })),
      effectiveCount: count,
      effectiveUptimePct: 100,
    };
  }

  const catalog: CatalogEntry | undefined = getCatalogEntry(entry.catalogId, state.customCatalog);
  if (!catalog) {
    return {
      namePl: entry.label || entry.catalogId,
      nameEn: entry.catalogId,
      inputs: [],
      outputs: [],
      effectiveCount: count,
      effectiveUptimePct: uptimePct,
    };
  }

  if (entry.kind === 'geyser' && entry.geyserParams) {
    const avgRate = getGeyserAverageRatePerSec(entry) * count * (uptimePct / 100);
    return {
      namePl: entry.label?.trim() || catalog.namePl,
      nameEn: catalog.nameEn,
      inputs: [],
      outputs: avgRate > EPS ? [{ resourceId: entry.geyserParams.resourceId, ratePerSec: avgRate }] : [],
      effectiveCount: count,
      effectiveUptimePct: uptimePct,
    };
  }

  if (entry.kind === 'plant') {
    if (whatIf.enabled) {
      count = count * whatIf.farmCountMultiplier;
    }
    const domesticated = entry.domesticated !== false;
    const growthMult = Math.max(0.1, entry.growthMultiplier ?? 1);
    // Dzika roślina: 0 zużycia i 4x wolniejszy wzrost
    const yieldScale = (domesticated ? 1 : 0.25) * growthMult * count * (uptimePct / 100);
    const inputScale = domesticated ? count * (uptimePct / 100) : 0;
    return {
      namePl: entry.label?.trim() || catalog.namePl,
      nameEn: catalog.nameEn,
      inputs: catalog.inputs
        .map((f) => ({ ...f, ratePerSec: f.ratePerSec * inputScale }))
        .filter((f) => f.ratePerSec > EPS),
      outputs: catalog.outputs
        .map((f) => ({ ...f, ratePerSec: f.ratePerSec * yieldScale }))
        .filter((f) => f.ratePerSec > EPS),
      effectiveCount: count,
      effectiveUptimePct: uptimePct,
    };
  }

  if (entry.kind === 'critter') {
    const tamed = entry.tamed !== false;
    const scale = (tamed ? 1 : 0.25) * count * (uptimePct / 100);
    return {
      namePl: entry.label?.trim() || catalog.namePl,
      nameEn: catalog.nameEn,
      inputs: catalog.inputs
        .map((f) => ({ ...f, ratePerSec: f.ratePerSec * scale }))
        .filter((f) => f.ratePerSec > EPS),
      outputs: catalog.outputs
        .map((f) => ({ ...f, ratePerSec: f.ratePerSec * scale }))
        .filter((f) => f.ratePerSec > EPS),
      effectiveCount: count,
      effectiveUptimePct: uptimePct,
    };
  }

  // Budynek / wpis własny
  let rawInputs = [...catalog.inputs];
  let rawOutputs = [...catalog.outputs];

  if (catalog.recipes && catalog.recipes.length > 0) {
    const recipe =
      catalog.recipes.find((r) => r.id === entry.recipeId) ?? catalog.recipes[0];
    if (recipe) {
      rawInputs = [...rawInputs, ...recipe.inputs];
      rawOutputs = [...rawOutputs, ...recipe.outputs];
      if (recipe.powerDeltaW !== undefined && recipe.powerDeltaW !== 0) {
        if (recipe.powerDeltaW > 0) {
          rawOutputs.push({ resourceId: 'power', ratePerSec: recipe.powerDeltaW });
        } else {
          rawInputs.push({ resourceId: 'power', ratePerSec: Math.abs(recipe.powerDeltaW) });
        }
      }
      if (recipe.heatDeltaDtuPerSec !== undefined && recipe.heatDeltaDtuPerSec !== 0) {
        if (recipe.heatDeltaDtuPerSec > 0) {
          rawOutputs.push({ resourceId: 'heat', ratePerSec: recipe.heatDeltaDtuPerSec });
        } else {
          rawInputs.push({ resourceId: 'heat', ratePerSec: Math.abs(recipe.heatDeltaDtuPerSec) });
        }
      }
    }
  }

  // What-if mnożnik dla generatorów
  const isGenerator = rawOutputs.some((o) => o.resourceId === 'power');
  if (whatIf.enabled && isGenerator) {
    uptimePct = Math.min(100, uptimePct * whatIf.generatorUptimeMultiplier);
  }

  const scale = count * (uptimePct / 100);
  const tuneUpMult = entry.tuneUp && catalog.supportsTuneUp ? 1.5 : 1.0;

  return {
    namePl: entry.label?.trim() || catalog.namePl,
    nameEn: catalog.nameEn,
    inputs: rawInputs
      .map((f) => ({ ...f, ratePerSec: f.ratePerSec * scale }))
      .filter((f) => f.ratePerSec > EPS),
    outputs: rawOutputs
      .map((f) => ({
        ...f,
        ratePerSec:
          f.resourceId === 'power'
            ? f.ratePerSec * scale * tuneUpMult
            : f.ratePerSec * scale,
      }))
      .filter((f) => f.ratePerSec > EPS),
    effectiveCount: count,
    effectiveUptimePct: uptimePct,
  };
}

export function isZoneInScope(zone: Zone, scope: ActiveScope): boolean {
  if (scope.type === 'colony') return true;
  if (zone.asteroidId !== scope.asteroidId) return false;
  if (scope.type === 'asteroid') return true;
  if (scope.type === 'tag') return zone.tag === scope.tag;
  return scope.zoneIds.includes(zone.id);
}

/**
 * Tworzy wirtualne wpisy dla trybu „Co jeśli?”, gdy użytkownik dodał dodatkowych Duplikantów.
 */
function getEffectiveEntries(state: ColonyState, scope: ActiveScope): ColonyEntry[] {
  const zonesById = new Map<string, Zone>(state.zones.map((z) => [z.id, z]));
  const result = state.entries.filter((entry) => {
    if (!entry.enabled) return false;
    const zone = zonesById.get(entry.zoneId);
    if (!zone || !zone.enabled) return false;
    return isZoneInScope(zone, scope);
  });

  if (state.whatIf.enabled) {
    const firstActiveZone =
      state.zones.find((z) => z.enabled && isZoneInScope(z, scope)) ?? state.zones[0];
    if (firstActiveZone) {
      if (state.whatIf.extraStandardDupes !== 0) {
        const delta = Math.max(0, state.whatIf.extraStandardDupes);
        if (delta > 0) {
          result.push({
            id: '__whatif_std__',
            asteroidId: firstActiveZone.asteroidId,
            zoneId: firstActiveZone.id,
            catalogId: 'duplicant_standard',
            kind: 'duplicant_group',
            label: 'Symulacja: +Standardowi',
            count: delta,
            uptimePct: 100,
            enabled: true,
            duplicantConfig: DUPLICANT_DEFAULT_STANDARD,
          });
        }
      }
      if (state.whatIf.extraBionicDupes > 0) {
        result.push({
          id: '__whatif_bio__',
          asteroidId: firstActiveZone.asteroidId,
          zoneId: firstActiveZone.id,
          catalogId: 'duplicant_bionic',
          kind: 'duplicant_group',
          label: 'Symulacja: +Bioniczni',
          count: state.whatIf.extraBionicDupes,
          uptimePct: 100,
          enabled: true,
          duplicantConfig: DUPLICANT_DEFAULT_BIONIC,
        });
      }
    }
  }

  return result;
}

export function calculateBalance(
  state: ColonyState,
  scopeOverride?: ActiveScope
): CalculationResult {
  const scope = scopeOverride ?? state.scope;
  const zonesById = new Map<string, Zone>(state.zones.map((z) => [z.id, z]));
  const asteroidsById = new Map<string, Asteroid>(state.asteroids.map((a) => [a.id, a]));
  const entries = getEffectiveEntries(state, scope);

  const producersMap: Record<string, FlowContributor[]> = {};
  const consumersMap: Record<string, FlowContributor[]> = {};
  const prodByZoneAndRes: Record<string, Record<string, number>> = {};
  const consByZoneAndRes: Record<string, Record<string, number>> = {};
  const entityCountByZone: Record<string, { entries: number; entities: number }> = {};

  let standardDupesCount = 0;
  let bionicDupesCount = 0;

  const ensureZoneBucket = (zoneId: string) => {
    if (!prodByZoneAndRes[zoneId]) prodByZoneAndRes[zoneId] = {};
    if (!consByZoneAndRes[zoneId]) consByZoneAndRes[zoneId] = {};
    if (!entityCountByZone[zoneId]) entityCountByZone[zoneId] = { entries: 0, entities: 0 };
  };

  const allResIds = new Set<string>();

  for (const entry of entries) {
    const zone = zonesById.get(entry.zoneId);
    const asteroid = asteroidsById.get(entry.asteroidId);
    if (!zone || !asteroid) continue;

    ensureZoneBucket(zone.id);
    const bucket = entityCountByZone[zone.id]!;
    if (!entry.id.startsWith('__whatif_')) {
      bucket.entries += 1;
      bucket.entities += entry.count;
    }

    if (entry.kind === 'duplicant_group') {
      const isBionic = entry.duplicantConfig?.kind === 'bionic' || entry.catalogId === 'duplicant_bionic';
      if (isBionic) bionicDupesCount += entry.count;
      else standardDupesCount += entry.count;
    }

    const resolved = resolveEntryFlows(entry, state);

    for (const out of resolved.outputs) {
      if (out.ratePerSec <= EPS) continue;
      allResIds.add(out.resourceId);
      if (!producersMap[out.resourceId]) producersMap[out.resourceId] = [];
      producersMap[out.resourceId]!.push({
        entryId: entry.id,
        zoneId: zone.id,
        zoneName: zone.name,
        zoneTag: zone.tag,
        zoneColor: zone.color,
        asteroidId: asteroid.id,
        asteroidName: asteroid.name,
        catalogId: entry.catalogId,
        namePl: resolved.namePl,
        nameEn: resolved.nameEn,
        count: resolved.effectiveCount,
        uptimePct: resolved.effectiveUptimePct,
        ratePerSec: out.ratePerSec,
        sharePct: 0,
        notePl: out.notePl,
      });
      prodByZoneAndRes[zone.id]![out.resourceId] =
        (prodByZoneAndRes[zone.id]![out.resourceId] ?? 0) + out.ratePerSec;
    }

    for (const inp of resolved.inputs) {
      if (inp.ratePerSec <= EPS) continue;
      allResIds.add(inp.resourceId);
      if (!consumersMap[inp.resourceId]) consumersMap[inp.resourceId] = [];
      consumersMap[inp.resourceId]!.push({
        entryId: entry.id,
        zoneId: zone.id,
        zoneName: zone.name,
        zoneTag: zone.tag,
        zoneColor: zone.color,
        asteroidId: asteroid.id,
        asteroidName: asteroid.name,
        catalogId: entry.catalogId,
        namePl: resolved.namePl,
        nameEn: resolved.nameEn,
        count: resolved.effectiveCount,
        uptimePct: resolved.effectiveUptimePct,
        ratePerSec: inp.ratePerSec,
        sharePct: 0,
        notePl: inp.notePl,
      });
      consByZoneAndRes[zone.id]![inp.resourceId] =
        (consByZoneAndRes[zone.id]![inp.resourceId] ?? 0) + inp.ratePerSec;
    }
  }

  const resources: Record<string, ResourceFlowSummary> = {};
  const allLinks: ZoneTransferLink[] = [];
  const activeResourceIds: string[] = [];
  const deficitIds: string[] = [];
  const intermediateIds: string[] = [];

  for (const resId of allResIds) {
    const producers = (producersMap[resId] ?? []).sort((a, b) => b.ratePerSec - a.ratePerSec);
    const consumers = (consumersMap[resId] ?? []).sort((a, b) => b.ratePerSec - a.ratePerSec);

    const producedPerSec = producers.reduce((acc, p) => acc + p.ratePerSec, 0);
    const consumedPerSec = consumers.reduce((acc, c) => acc + c.ratePerSec, 0);
    const netPerSec = producedPerSec - consumedPerSec;
    const throughputPerSec = Math.min(producedPerSec, consumedPerSec);

    for (const p of producers) {
      p.sharePct = producedPerSec > EPS ? (p.ratePerSec / producedPerSec) * 100 : 0;
    }
    for (const c of consumers) {
      c.sharePct = consumedPerSec > EPS ? (c.ratePerSec / consumedPerSec) * 100 : 0;
    }

    // 1. Rozdziel obieg lokalny (wewnątrz tej samej strefy) od transferów między strefami (A -> B)
    let localLoopPerSec = 0;
    const zoneSurpluses: Array<{ zoneId: string; amount: number; totalProd: number }> = [];
    const zoneDeficits: Array<{ zoneId: string; amount: number; totalCons: number }> = [];

    const zoneIdsWithRes = new Set<string>();
    for (const p of producers) zoneIdsWithRes.add(p.zoneId);
    for (const c of consumers) zoneIdsWithRes.add(c.zoneId);

    for (const zId of zoneIdsWithRes) {
      const zProd = prodByZoneAndRes[zId]?.[resId] ?? 0;
      const zCons = consByZoneAndRes[zId]?.[resId] ?? 0;
      const local = Math.min(zProd, zCons);
      localLoopPerSec += local;
      if (zProd - local > EPS) {
        zoneSurpluses.push({ zoneId: zId, amount: zProd - local, totalProd: zProd });
      }
      if (zCons - local > EPS) {
        zoneDeficits.push({ zoneId: zId, amount: zCons - local, totalCons: zCons });
      }
    }

    // 2. Proporcjonalne łączenie nadwyżki stref produkujących z deficytem stref konsumujących
    const totalSurplusPool = zoneSurpluses.reduce((acc, s) => acc + s.amount, 0);
    const totalDeficitPool = zoneDeficits.reduce((acc, d) => acc + d.amount, 0);
    const crossTransferPerSec = Math.min(totalSurplusPool, totalDeficitPool);

    const links: ZoneTransferLink[] = [];
    if (crossTransferPerSec > EPS && totalSurplusPool > EPS && totalDeficitPool > EPS) {
      for (const s of zoneSurpluses) {
        const fromZone = zonesById.get(s.zoneId);
        if (!fromZone) continue;
        for (const d of zoneDeficits) {
          const toZone = zonesById.get(d.zoneId);
          if (!toZone) continue;
          const transferRate = crossTransferPerSec * (s.amount / totalSurplusPool) * (d.amount / totalDeficitPool);
          if (transferRate <= EPS) continue;
          const link: ZoneTransferLink = {
            resourceId: resId,
            fromZoneId: fromZone.id,
            fromZoneName: fromZone.name,
            fromZoneColor: fromZone.color,
            toZoneId: toZone.id,
            toZoneName: toZone.name,
            toZoneColor: toZone.color,
            ratePerSec: transferRate,
            shareOfProducerPct: s.totalProd > EPS ? (transferRate / s.totalProd) * 100 : 0,
            shareOfConsumerPct: d.totalCons > EPS ? (transferRate / d.totalCons) * 100 : 0,
          };
          links.push(link);
          allLinks.push(link);
        }
      }
      links.sort((a, b) => b.ratePerSec - a.ratePerSec);
    }

    let role: ResourceFlowRole;
    if (crossTransferPerSec > EPS) {
      role = 'intermediate_cross';
    } else if (localLoopPerSec > EPS) {
      role = 'intermediate_same';
    } else if (producedPerSec > EPS && consumedPerSec <= EPS) {
      role = 'source';
    } else {
      role = 'sink';
    }

    const absTol = Math.max(EPS, Math.max(producedPerSec, consumedPerSec) * 0.005);
    let status: ResourceFlowSummary['status'] = 'unused';
    if (producedPerSec <= EPS && consumedPerSec <= EPS) {
      status = 'unused';
    } else if (Math.abs(netPerSec) <= absTol) {
      status = 'balanced';
    } else if (netPerSec > 0) {
      status = 'surplus';
    } else {
      status = 'deficit';
    }

    const selfSufficiencyPct =
      consumedPerSec > EPS ? Math.min(999, (producedPerSec / consumedPerSec) * 100) : 100;

    const stockBase = state.stocks[resId];
    let cyclesRemaining: number | undefined;
    if (stockBase !== undefined && stockBase >= 0 && netPerSec < -EPS) {
      cyclesRemaining = stockBase / Math.abs(netPerSec * CYCLE_SECONDS);
    }

    resources[resId] = {
      resourceId: resId,
      producedPerSec,
      consumedPerSec,
      netPerSec,
      throughputPerSec,
      localLoopPerSec,
      crossTransferPerSec,
      selfSufficiencyPct,
      role,
      status,
      producers,
      consumers,
      links,
      stockBase,
      cyclesRemaining,
    };

    if (status !== 'unused') {
      activeResourceIds.push(resId);
    }
    if (status === 'deficit') {
      deficitIds.push(resId);
    }
    if (role === 'intermediate_cross' || role === 'intermediate_same') {
      intermediateIds.push(resId);
    }
  }

  // Zbuduj podsumowanie osobne dla każdej strefy w zasięgu
  const zoneSummaries: Record<string, ZoneSummary> = {};
  for (const zone of state.zones) {
    if (!isZoneInScope(zone, scope)) continue;
    const producedByResource = prodByZoneAndRes[zone.id] ?? {};
    const consumedByResource = consByZoneAndRes[zone.id] ?? {};
    const netByResource: Record<string, number> = {};
    const allZoneRes = new Set([
      ...Object.keys(producedByResource),
      ...Object.keys(consumedByResource),
    ]);

    const incomingLinks = allLinks.filter((l) => l.toZoneId === zone.id);
    const outgoingLinks = allLinks.filter((l) => l.fromZoneId === zone.id);
    const incomingByRes: Record<string, number> = {};
    const outgoingByRes: Record<string, number> = {};

    for (const l of incomingLinks) {
      incomingByRes[l.resourceId] = (incomingByRes[l.resourceId] ?? 0) + l.ratePerSec;
    }
    for (const l of outgoingLinks) {
      outgoingByRes[l.resourceId] = (outgoingByRes[l.resourceId] ?? 0) + l.ratePerSec;
    }

    const externalInputs: Array<{ resourceId: string; ratePerSec: number }> = [];
    const externalOutputs: Array<{ resourceId: string; ratePerSec: number }> = [];
    const localLoops: Array<{ resourceId: string; ratePerSec: number }> = [];

    for (const rId of allZoneRes) {
      const p = producedByResource[rId] ?? 0;
      const c = consumedByResource[rId] ?? 0;
      netByResource[rId] = p - c;

      const local = Math.min(p, c);
      if (local > EPS) {
        localLoops.push({ resourceId: rId, ratePerSec: local });
      }
      const extIn = Math.max(0, c - local - (incomingByRes[rId] ?? 0));
      if (extIn > EPS) {
        externalInputs.push({ resourceId: rId, ratePerSec: extIn });
      }
      const extOut = Math.max(0, p - local - (outgoingByRes[rId] ?? 0));
      if (extOut > EPS) {
        externalOutputs.push({ resourceId: rId, ratePerSec: extOut });
      }
    }

    const counts = entityCountByZone[zone.id] ?? { entries: 0, entities: 0 };
    zoneSummaries[zone.id] = {
      zone,
      entryCount: counts.entries,
      totalEntities: counts.entities,
      producedByResource,
      consumedByResource,
      netByResource,
      incomingLinks,
      outgoingLinks,
      externalInputs,
      externalOutputs,
      localLoops,
      powerNetW: netByResource['power'] ?? 0,
      heatNetDtuPerSec: netByResource['heat'] ?? 0,
    };
  }

  return {
    resources,
    activeResourceIds,
    deficitIds,
    intermediateIds,
    allLinks,
    zoneSummaries,
    standardDupesCount,
    bionicDupesCount,
  };
}

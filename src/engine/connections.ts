import type { CalculationResult, ColonyState, Zone, ZoneConnection } from '../types/oni';
import { calculateBalance } from './calculator';

const EPS = 1e-6;

export interface ConnectionMetric {
  connection: ZoneConnection;
  fromZone: Zone;
  toZone: Zone;
  /** Ile strefa źródłowa faktycznie produkuje (nadwyżka lokalna lub całość produkcji) */
  producedPerSec: number;
  /** Ile strefa docelowa faktycznie zużywa */
  consumedPerSec: number;
  /** Faktyczny wyliczony przepływ na tej linii (manualRate lub min(prod, cons)) */
  flowPerSec: number;
  /** Czy strefa źródłowa w pełni pokrywa popyt celu */
  status: 'ok' | 'partial' | 'planned' | 'missing_source';
  isManual: boolean;
}

export function evaluateZoneConnections(
  state: ColonyState,
  asteroidId: string
): ConnectionMetric[] {
  const astResult = calculateBalance(state, { type: 'asteroid', asteroidId });
  return evaluateConnectionsFromResult(state, asteroidId, astResult);
}

export function evaluateConnectionsFromResult(
  state: ColonyState,
  asteroidId: string,
  astResult: CalculationResult
): ConnectionMetric[] {
  const zonesById = new Map(state.zones.map((z) => [z.id, z]));
  const conns = state.connections.filter((c) => c.asteroidId === asteroidId);

  // Zlicz liczbę wychodzących/wchodzących linii na (strefa, zasób) do proporcjonalnego podziału
  const outCountByZoneRes = new Map<string, number>();
  const inCountByZoneRes = new Map<string, number>();
  for (const c of conns) {
    const ok = `${c.fromZoneId}::${c.resourceId}`;
    const ik = `${c.toZoneId}::${c.resourceId}`;
    outCountByZoneRes.set(ok, (outCountByZoneRes.get(ok) ?? 0) + 1);
    inCountByZoneRes.set(ik, (inCountByZoneRes.get(ik) ?? 0) + 1);
  }

  return conns
    .map((c): ConnectionMetric | null => {
      const fromZone = zonesById.get(c.fromZoneId);
      const toZone = zonesById.get(c.toZoneId);
      if (!fromZone || !toZone) return null;

      const fromSum = astResult.zoneSummaries[fromZone.id];
      const toSum = astResult.zoneSummaries[toZone.id];
      const totalProduced = fromSum?.producedByResource[c.resourceId] ?? 0;
      const totalConsumed = toSum?.consumedByResource[c.resourceId] ?? 0;

      // Jeśli strefa A dostarcza np. wodę do 3 różnych obszarów, pokazujemy realny udział tej linii
      const outShare = 1 / (outCountByZoneRes.get(`${c.fromZoneId}::${c.resourceId}`) ?? 1);
      const inShare = 1 / (inCountByZoneRes.get(`${c.toZoneId}::${c.resourceId}`) ?? 1);

      const hasProd = totalProduced > EPS;
      const hasCons = totalConsumed > EPS;

      if (c.manualRatePerSec !== undefined && c.manualRatePerSec > 0) {
        const flow = c.manualRatePerSec;
        const status: ConnectionMetric['status'] = !hasProd
          ? 'planned'
          : totalProduced + EPS >= flow
            ? 'ok'
            : 'partial';
        return {
          connection: c,
          fromZone,
          toZone,
          producedPerSec: totalProduced,
          consumedPerSec: totalConsumed,
          flowPerSec: flow,
          status,
          isManual: true,
        };
      }

      if (!hasProd && !hasCons) {
        return {
          connection: c,
          fromZone,
          toZone,
          producedPerSec: 0,
          consumedPerSec: 0,
          flowPerSec: 0,
          status: 'planned',
          isManual: false,
        };
      }

      if (!hasProd && hasCons) {
        return {
          connection: c,
          fromZone,
          toZone,
          producedPerSec: 0,
          consumedPerSec: totalConsumed,
          flowPerSec: totalConsumed * inShare,
          status: 'missing_source',
          isManual: false,
        };
      }

      if (hasProd && !hasCons) {
        return {
          connection: c,
          fromZone,
          toZone,
          producedPerSec: totalProduced,
          consumedPerSec: 0,
          flowPerSec: totalProduced * outShare,
          status: 'ok',
          isManual: false,
        };
      }

      // Obie strefy aktywne: policz proporcjonalnie na podstawie popytu innych celów
      const siblingTargets = conns.filter(
        (x) => x.fromZoneId === c.fromZoneId && x.resourceId === c.resourceId
      );
      const sumTargetDemand = siblingTargets.reduce(
        (acc, x) => acc + (astResult.zoneSummaries[x.toZoneId]?.consumedByResource[c.resourceId] ?? 0),
        0
      );
      const allocatedSupply =
        sumTargetDemand > EPS
          ? totalProduced * (totalConsumed / sumTargetDemand)
          : totalProduced * outShare;
      const flow = Math.min(allocatedSupply, totalConsumed);
      const status: ConnectionMetric['status'] =
        allocatedSupply + EPS >= totalConsumed * 0.995 ? 'ok' : 'partial';

      return {
        connection: c,
        fromZone,
        toZone,
        producedPerSec: allocatedSupply,
        consumedPerSec: totalConsumed,
        flowPerSec: flow,
        status,
        isManual: false,
      };
    })
    .filter((m): m is ConnectionMetric => m !== null);
}

/**
 * Sugeruje brakujące połączenia na podstawie realnych nadwyżek/zapotrzebowań wykrytych między strefami.
 */
export function detectUnlinkedConnections(
  state: ColonyState,
  asteroidId: string,
  astResult: CalculationResult
): Array<Omit<ZoneConnection, 'id'>> {
  const existing = new Set(
    state.connections
      .filter((c) => c.asteroidId === asteroidId)
      .map((c) => `${c.fromZoneId}::${c.toZoneId}::${c.resourceId}`)
  );

  return astResult.allLinks
    .filter((l) => l.resourceId !== 'power' && l.resourceId !== 'heat')
    .filter((l) => !existing.has(`${l.fromZoneId}::${l.toZoneId}::${l.resourceId}`))
    .map((l) => ({
      asteroidId,
      fromZoneId: l.fromZoneId,
      toZoneId: l.toZoneId,
      resourceId: l.resourceId,
    }));
}

/**
 * Prosty topologiczny układ lewo → prawo dla obszarów połączonych liniami.
 */
export function computeAutoLayout(
  zones: Zone[],
  connections: ZoneConnection[]
): Record<string, { x: number; y: number }> {
  if (zones.length === 0) return {};

  const ids = zones.map((z) => z.id);
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  for (const id of ids) {
    inDegree.set(id, 0);
    adj.set(id, []);
  }

  for (const c of connections) {
    if (!inDegree.has(c.fromZoneId) || !inDegree.has(c.toZoneId)) continue;
    if (c.fromZoneId === c.toZoneId) continue;
    adj.get(c.fromZoneId)!.push(c.toZoneId);
    inDegree.set(c.toZoneId, (inDegree.get(c.toZoneId) ?? 0) + 1);
  }

  const level = new Map<string, number>();
  const queue: string[] = [];
  for (const id of ids) {
    if ((inDegree.get(id) ?? 0) === 0) {
      queue.push(id);
      level.set(id, 0);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++]!;
    const curLvl = level.get(cur) ?? 0;
    for (const nxt of adj.get(cur) ?? []) {
      const nextLvl = Math.max(level.get(nxt) ?? 0, curLvl + 1);
      level.set(nxt, nextLvl);
      const deg = (inDegree.get(nxt) ?? 1) - 1;
      inDegree.set(nxt, deg);
      if (deg === 0) queue.push(nxt);
    }
  }

  // Cykl (np. pH2O -> Oczyszczalnia -> Woda -> SPOM -> Mieszkalny -> pH2O): przypisz pozostałe
  for (const id of ids) {
    if (!level.has(id)) level.set(id, 0);
  }

  // Ogranicz maksymalną liczbę kolumn i ułóż ładnie wierszami
  const byCol = new Map<number, Zone[]>();
  for (const z of zones) {
    const col = Math.min(4, level.get(z.id) ?? 0);
    if (!byCol.has(col)) byCol.set(col, []);
    byCol.get(col)!.push(z);
  }

  const positions: Record<string, { x: number; y: number }> = {};
  const colKeys = Array.from(byCol.keys()).sort((a, b) => a - b);
  colKeys.forEach((col, colIdx) => {
    const list = byCol.get(col)!;
    list.forEach((z, rowIdx) => {
      positions[z.id] = {
        x: 50 + colIdx * 420,
        y: 50 + rowIdx * 250,
      };
    });
  });

  return positions;
}

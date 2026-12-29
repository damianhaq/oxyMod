import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  RotateCcw,
  SlidersHorizontal,
  RefreshCcw,
  ArrowRight,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import type {
  CalculationResult,
  ColonyState,
  TimeDisplayUnit,
  WhatIfDelta,
} from '../types/oni';
import { getResourceDef } from '../data/resources';
import { formatHeatPerSec, formatRate, formatWatts } from '../engine/units';

interface FlowMapViewProps {
  state: ColonyState;
  result: CalculationResult;
  timeUnit: TimeDisplayUnit;
  onUpdateWhatIf: (patch: Partial<WhatIfDelta>) => void;
  onResetWhatIf: () => void;
  onSelectResource: (resourceId: string) => void;
}

export function FlowMapView({
  state,
  result,
  timeUnit,
  onUpdateWhatIf,
  onResetWhatIf,
  onSelectResource,
}: FlowMapViewProps) {
  const [hoveredZoneId, setHoveredZoneId] = useState<string | null>(null);
  const [hoveredResId, setHoveredResId] = useState<string | null>(null);

  const crossIntermediates = useMemo(
    () =>
      result.intermediateIds
        .map((id) => result.resources[id]!)
        .filter((r) => r.role === 'intermediate_cross')
        .sort((a, b) => b.crossTransferPerSec - a.crossTransferPerSec),
    [result]
  );

  const localLoops = useMemo(
    () =>
      result.intermediateIds
        .map((id) => result.resources[id]!)
        .filter((r) => r.localLoopPerSec > 1e-6)
        .sort((a, b) => b.localLoopPerSec - a.localLoopPerSec),
    [result]
  );

  // Przygotowanie eleganckiego diagramu SVG (Producenci -> Zasoby półprodukty -> Odbiorcy)
  const flowGraph = useMemo(() => {
    const links = result.allLinks
      .filter((l) => l.ratePerSec > 1e-6 && l.resourceId !== 'power' && l.resourceId !== 'heat')
      .slice(0, 18);

    const fromIds = Array.from(new Set(links.map((l) => l.fromZoneId)));
    const resIds = Array.from(new Set(links.map((l) => l.resourceId)));
    const toIds = Array.from(new Set(links.map((l) => l.toZoneId)));

    const zoneMap = new Map(state.zones.map((z) => [z.id, z]));
    const rowGap = 44;
    const topPad = 44;
    const maxRows = Math.max(fromIds.length, resIds.length, toIds.length, 1);
    const height = Math.max(260, topPad + maxRows * rowGap + 24);

    const layoutCol = (ids: string[]) => {
      const totalH = (ids.length - 1) * rowGap;
      const startY = topPad + (height - topPad - 24 - totalH) / 2;
      const map: Record<string, number> = {};
      ids.forEach((id, i) => {
        map[id] = startY + i * rowGap;
      });
      return map;
    };

    return {
      links,
      fromIds,
      resIds,
      toIds,
      zoneMap,
      height,
      fromY: layoutCol(fromIds),
      resY: layoutCol(resIds),
      toY: layoutCol(toIds),
    };
  }, [result.allLinks, state.zones]);

  const truncate = (text: string, max: number) =>
    text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

  // Dane wykresu energii
  const powerChartData = useMemo(() => {
    const p = result.resources['power'];
    if (!p) return [];
    return [
      ...p.producers.map((c) => ({
        name: truncate(c.namePl, 26),
        value: Math.round(c.ratePerSec),
        type: 'gen',
      })),
      ...p.consumers.map((c) => ({
        name: truncate(c.namePl, 26),
        value: -Math.round(c.ratePerSec),
        type: 'load',
      })),
    ].slice(0, 12);
  }, [result.resources]);

  // Dane wykresu ciepła
  const heatChartData = useMemo(() => {
    const h = result.resources['heat'];
    if (!h) return [];
    return [
      ...h.producers.map((c) => ({
        name: truncate(c.namePl, 26),
        value: Number((c.ratePerSec / 1000).toFixed(1)),
        type: 'heat',
      })),
      ...h.consumers.map((c) => ({
        name: truncate(c.namePl, 26),
        value: -Number((c.ratePerSec / 1000).toFixed(1)),
        type: 'cool',
      })),
    ].slice(0, 10);
  }, [result.resources]);

  const isEdgeHighlighted = (fromId: string, resId: string, toId: string) => {
    if (!hoveredZoneId && !hoveredResId) return true;
    if (hoveredResId && resId === hoveredResId) return true;
    if (hoveredZoneId && (fromId === hoveredZoneId || toId === hoveredZoneId)) return true;
    return false;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-[var(--text)]">
            Przepływy półproduktów i wykresy
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Najedź myszą na dowolny obszar lub zasób na diagramie, aby podświetlić cały łańcuch przekazywania półproduktów.
          </p>
        </div>
      </div>

      {/* Interaktywny diagram SVG przepływów */}
      <section className="hud-panel p-4 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-bold text-[var(--text)] flex items-center gap-2">
            <ArrowLeftRight size={15} className="text-[var(--amber)]" />
            Mapa transferów materiałowych ({flowGraph.resIds.length} zasobów)
          </h2>
          <div className="flex items-center gap-3 text-[11px] text-[var(--text-dim)]">
            <span>
              {crossIntermediates.length > flowGraph.resIds.length
                ? 'Energia i ciepło w wykresach poniżej'
                : 'Obszar źródłowy → Półprodukt → Obszar docelowy'}
            </span>
          </div>
        </div>

        {flowGraph.links.length === 0 ? (
          <div className="py-10 text-center text-xs text-[var(--text-muted)]">
            Brak transferów między różnymi obszarami w aktualnie wybranym zakresie.
            Przełącz zakres na „Cała asteroida”, aby zobaczyć przepływy między projektami.
          </div>
        ) : (
          <svg
            viewBox={`0 0 980 ${flowGraph.height}`}
            className="w-full min-w-[740px] select-none"
            role="img"
            aria-label="Diagram przepływu półproduktów między obszarami"
          >
            {/* Nagłówki kolumn */}
            <text x="130" y="20" textAnchor="middle" fill="#66798e" fontSize="11" fontWeight="600">
              PRODUCUJE (OBSZAR)
            </text>
            <text x="490" y="20" textAnchor="middle" fill="#66798e" fontSize="11" fontWeight="600">
              PÓŁPRODUKT
            </text>
            <text x="850" y="20" textAnchor="middle" fill="#66798e" fontSize="11" fontWeight="600">
              ZUŻYWA (OBSZAR)
            </text>

            {/* Krzywe Beziera: Producent -> Półprodukt -> Konsument */}
            {flowGraph.links.map((l, idx) => {
              const y1 = flowGraph.fromY[l.fromZoneId] ?? 50;
              const yMid = flowGraph.resY[l.resourceId] ?? 50;
              const y2 = flowGraph.toY[l.toZoneId] ?? 50;
              const resDef = getResourceDef(l.resourceId);
              const active = isEdgeHighlighted(l.fromZoneId, l.resourceId, l.toZoneId);
              const strokeOpacity = active ? 0.68 : 0.08;
              const strokeWidth = active ? 2.4 : 1.2;

              return (
                <g key={`${l.fromZoneId}-${l.resourceId}-${l.toZoneId}-${idx}`}>
                  <path
                    d={`M 248 ${y1} C 325 ${y1}, 330 ${yMid}, 390 ${yMid}`}
                    fill="none"
                    stroke={resDef.color}
                    strokeWidth={strokeWidth}
                    strokeOpacity={strokeOpacity}
                    style={{ transition: 'stroke-opacity 150ms ease' }}
                  />
                  <path
                    d={`M 590 ${yMid} C 650 ${yMid}, 655 ${y2}, 732 ${y2}`}
                    fill="none"
                    stroke={resDef.color}
                    strokeWidth={strokeWidth}
                    strokeOpacity={strokeOpacity}
                    style={{ transition: 'stroke-opacity 150ms ease' }}
                  />
                </g>
              );
            })}

            {/* Kolumna 1: Obszary źródłowe */}
            {flowGraph.fromIds.map((id) => {
              const z = flowGraph.zoneMap.get(id);
              const y = flowGraph.fromY[id] ?? 50;
              const active =
                !hoveredZoneId && !hoveredResId
                  ? true
                  : hoveredZoneId === id ||
                    flowGraph.links.some((l) => l.fromZoneId === id && l.resourceId === hoveredResId);
              return (
                <g
                  key={`from-${id}`}
                  transform={`translate(12, ${y - 16})`}
                  opacity={active ? 1 : 0.35}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredZoneId(id)}
                  onMouseLeave={() => setHoveredZoneId(null)}
                >
                  <title>{z?.name ?? id}</title>
                  <rect
                    width="236"
                    height="32"
                    rx="8"
                    fill="#192431"
                    stroke={hoveredZoneId === id ? z?.color ?? '#38bdf8' : '#2b3c4f'}
                    strokeWidth="1.2"
                  />
                  <circle cx="14" cy="16" r="4.5" fill={z?.color ?? '#38bdf8'} />
                  <text
                    x="26"
                    y="20"
                    fill="#e8eff6"
                    fontSize="11.2"
                    fontWeight="500"
                  >
                    {truncate(z?.name ?? id, 28)}
                  </text>
                </g>
              );
            })}

            {/* Kolumna 2: Półprodukty */}
            {flowGraph.resIds.map((rId) => {
              const def = getResourceDef(rId);
              const sum = result.resources[rId];
              const y = flowGraph.resY[rId] ?? 50;
              const rateText = sum
                ? formatRate(sum.crossTransferPerSec, def.unit, timeUnit, { compact: true }).fullText
                : '';
              const active =
                !hoveredZoneId && !hoveredResId
                  ? true
                  : hoveredResId === rId ||
                    flowGraph.links.some(
                      (l) =>
                        l.resourceId === rId &&
                        (l.fromZoneId === hoveredZoneId || l.toZoneId === hoveredZoneId)
                    );
              return (
                <g
                  key={`res-${rId}`}
                  transform={`translate(390, ${y - 17})`}
                  opacity={active ? 1 : 0.3}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredResId(rId)}
                  onMouseLeave={() => setHoveredResId(null)}
                  onClick={() => onSelectResource(rId)}
                >
                  <title>{`${def.namePl} — ${rateText}`}</title>
                  <rect
                    width="200"
                    height="34"
                    rx="17"
                    fill="#121a24"
                    stroke={def.color}
                    strokeWidth={hoveredResId === rId ? '2' : '1.2'}
                  />
                  <text
                    x="100"
                    y="15"
                    textAnchor="middle"
                    fill="#e8eff6"
                    fontSize="11"
                    fontWeight="600"
                  >
                    {truncate(def.namePl, 24)}
                  </text>
                  <text
                    x="100"
                    y="27"
                    textAnchor="middle"
                    fill={def.color}
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    ⇄ {rateText}
                  </text>
                </g>
              );
            })}

            {/* Kolumna 3: Obszary docelowe */}
            {flowGraph.toIds.map((id) => {
              const z = flowGraph.zoneMap.get(id);
              const y = flowGraph.toY[id] ?? 50;
              const active =
                !hoveredZoneId && !hoveredResId
                  ? true
                  : hoveredZoneId === id ||
                    flowGraph.links.some((l) => l.toZoneId === id && l.resourceId === hoveredResId);
              return (
                <g
                  key={`to-${id}`}
                  transform={`translate(732, ${y - 16})`}
                  opacity={active ? 1 : 0.35}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredZoneId(id)}
                  onMouseLeave={() => setHoveredZoneId(null)}
                >
                  <title>{z?.name ?? id}</title>
                  <rect
                    width="236"
                    height="32"
                    rx="8"
                    fill="#192431"
                    stroke={hoveredZoneId === id ? z?.color ?? '#38bdf8' : '#2b3c4f'}
                    strokeWidth="1.2"
                  />
                  <circle cx="14" cy="16" r="4.5" fill={z?.color ?? '#38bdf8'} />
                  <text
                    x="26"
                    y="20"
                    fill="#e8eff6"
                    fontSize="11.2"
                    fontWeight="500"
                  >
                    {truncate(z?.name ?? id, 28)}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </section>

      {/* Tabela lokalnych obiegów i lista transferów */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section className="hud-panel p-4">
          <h3 className="text-sm font-bold text-[var(--text)] flex items-center gap-2 mb-3">
            <RotateCcw size={15} className="text-[var(--cyan)]" />
            Obiegi lokalne (wewnątrz jednej strefy)
          </h3>
          {localLoops.length === 0 ? (
            <div className="text-xs text-[var(--text-dim)] italic">
              Brak zasobów zamykających się lokalnie wewnątrz jednego obszaru.
            </div>
          ) : (
            <div className="space-y-2">
              {localLoops.map((r) => {
                const def = getResourceDef(r.resourceId);
                return (
                  <button
                    key={r.resourceId}
                    type="button"
                    onClick={() => onSelectResource(r.resourceId)}
                    className="w-full p-2.5 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)] hover:border-[var(--border-strong)] flex items-center justify-between text-xs cursor-pointer"
                  >
                    <span className="font-medium text-[var(--text)]">{def.namePl}</span>
                    <span className="font-mono-num text-[#7dd3fc]">
                      ↺ {formatRate(r.localLoopPerSec, def.unit, timeUnit).fullText}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="hud-panel p-4">
          <h3 className="text-sm font-bold text-[var(--text)] flex items-center gap-2 mb-3">
            <ArrowLeftRight size={15} className="text-[var(--amber)]" />
            Wszystkie połączenia (A → B)
          </h3>
          {result.allLinks.length === 0 ? (
            <div className="text-xs text-[var(--text-dim)] italic">Brak transferów między strefami.</div>
          ) : (
            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
              {result.allLinks.slice(0, 14).map((l, idx) => {
                const def = getResourceDef(l.resourceId);
                return (
                  <div
                    key={`${l.fromZoneId}-${l.toZoneId}-${l.resourceId}-${idx}`}
                    className="p-2 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-1.5 min-w-0 truncate">
                      <span className="truncate text-[var(--text-muted)]">{l.fromZoneName}</span>
                      <ArrowRight size={11} className="text-[var(--amber)] shrink-0" />
                      <span className="font-semibold text-[var(--text)] shrink-0">{def.symbol}</span>
                      <ArrowRight size={11} className="text-[var(--amber)] shrink-0" />
                      <span className="truncate text-[var(--text-muted)]">{l.toZoneName}</span>
                    </div>
                    <span className="font-mono-num text-[#fcd34d] shrink-0">
                      {formatRate(l.ratePerSec, def.unit, timeUnit, { compact: true }).fullText}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Symulator „Co jeśli?” */}
      <section className="hud-panel p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <SlidersHorizontal size={15} className="text-[var(--cyan)]" />
            <h3 className="text-sm font-bold text-[var(--text)]">Symulator „Co jeśli?”</h3>
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer ml-2">
              <input
                type="checkbox"
                checked={state.whatIf.enabled}
                onChange={(e) => onUpdateWhatIf({ enabled: e.target.checked })}
                className="accent-[#38bdf8] w-4 h-4"
              />
              <span className="text-[var(--text-muted)]">
                {state.whatIf.enabled ? 'Aktywna symulacja' : 'Wyłączony'}
              </span>
            </label>
          </div>
          {state.whatIf.enabled && (
            <button type="button" className="hud-btn !py-1" onClick={onResetWhatIf}>
              <RefreshCcw size={12} />
              Resetuj
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)]">
            <div className="flex justify-between mb-1.5">
              <span className="text-[var(--text-muted)]">+ Dodatkowi Duplikanci</span>
              <span className="font-mono-num font-semibold">{state.whatIf.extraStandardDupes}</span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={1}
              value={state.whatIf.extraStandardDupes}
              onChange={(e) =>
                onUpdateWhatIf({ enabled: true, extraStandardDupes: Number(e.target.value) })
              }
              className="hud-range w-full"
            />
          </div>

          <div className="p-3 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)]">
            <div className="flex justify-between mb-1.5">
              <span className="text-[var(--text-muted)]">+ Dodatkowi Bionicy</span>
              <span className="font-mono-num font-semibold">{state.whatIf.extraBionicDupes}</span>
            </div>
            <input
              type="range"
              min={0}
              max={6}
              step={1}
              value={state.whatIf.extraBionicDupes}
              onChange={(e) =>
                onUpdateWhatIf({ enabled: true, extraBionicDupes: Number(e.target.value) })
              }
              className="hud-range w-full"
            />
          </div>

          <div className="p-3 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)]">
            <div className="flex justify-between mb-1.5">
              <span className="text-[var(--text-muted)]">Mnożnik generatorów</span>
              <span className="font-mono-num font-semibold">
                {Math.round(state.whatIf.generatorUptimeMultiplier * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={state.whatIf.generatorUptimeMultiplier}
              onChange={(e) =>
                onUpdateWhatIf({ enabled: true, generatorUptimeMultiplier: Number(e.target.value) })
              }
              className="hud-range w-full"
            />
          </div>

          <div className="p-3 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)]">
            <div className="flex justify-between mb-1.5">
              <span className="text-[var(--text-muted)]">Skala farm</span>
              <span className="font-mono-num font-semibold">
                {Math.round(state.whatIf.farmCountMultiplier * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.5}
              step={0.1}
              value={state.whatIf.farmCountMultiplier}
              onChange={(e) =>
                onUpdateWhatIf({ enabled: true, farmCountMultiplier: Number(e.target.value) })
              }
              className="hud-range w-full"
            />
          </div>
        </div>
      </section>

      {/* Wykresy energii i ciepła */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <section className="hud-panel p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[var(--text)]">Bilans energetyczny (W)</h3>
            <span className="font-mono-num text-xs text-[var(--amber)]">
              Netto: {formatWatts(result.resources['power']?.netPerSec ?? 0, true)}
            </span>
          </div>
          {powerChartData.length === 0 ? (
            <div className="text-xs text-[var(--text-dim)] italic py-8 text-center">Brak urządzeń elektrycznych</div>
          ) : (
            <div style={{ height: Math.max(260, powerChartData.length * 29) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={powerChartData} layout="vertical" margin={{ left: 6, right: 16 }}>
                  <XAxis type="number" stroke="#66798e" fontSize={11} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    stroke="#8ea1b5"
                    fontSize={10.5}
                    width={168}
                    interval={0}
                  />
                  <Tooltip
                    contentStyle={{
                      background: '#141d27',
                      border: '1px solid #33465a',
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="value" radius={[3, 3, 3, 3]}>
                    {powerChartData.map((d, i) => (
                      <Cell key={i} fill={d.type === 'gen' ? '#22c55e' : '#f59e0b'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="hud-panel p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[var(--text)]">Bilans ciepła (kDTU/s)</h3>
            <span className="font-mono-num text-xs text-[var(--coral)]">
              Netto: {formatHeatPerSec(result.resources['heat']?.netPerSec ?? 0, true)}
            </span>
          </div>
          {heatChartData.length === 0 ? (
            <div className="text-xs text-[var(--text-dim)] italic py-8 text-center">Brak źródeł ciepła</div>
          ) : (
            <div style={{ height: Math.max(260, heatChartData.length * 29) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={heatChartData} layout="vertical" margin={{ left: 6, right: 16 }}>
                  <XAxis type="number" stroke="#66798e" fontSize={11} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    stroke="#8ea1b5"
                    fontSize={10.5}
                    width={168}
                    interval={0}
                  />
                  <Tooltip
                    contentStyle={{
                      background: '#141d27',
                      border: '1px solid #33465a',
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="value" radius={[3, 3, 3, 3]}>
                    {heatChartData.map((d, i) => (
                      <Cell key={i} fill={d.type === 'heat' ? '#fb7185' : '#38bdf8'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

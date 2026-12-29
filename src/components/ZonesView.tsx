import { useMemo, useState } from 'react';
import {
  Plus,
  Copy,
  Edit3,
  Trash2,
  Power,
  ArrowLeftRight,
  RotateCcw,
  CheckSquare,
  Square,
  Eye,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import type {
  ActiveScope,
  ColonyState,
  TimeDisplayUnit,
  Zone,
  ZoneTag,
} from '../types/oni';
import { calculateBalance } from '../engine/calculator';
import { getResourceDef, ZONE_TAG_META } from '../data/resources';
import { formatHeatPerSec, formatRate, formatWatts } from '../engine/units';

interface ZonesViewProps {
  state: ColonyState;
  timeUnit: TimeDisplayUnit;
  onAddZone: () => void;
  onEditZone: (zone: Zone) => void;
  onToggleZone: (zoneId: string) => void;
  onDuplicateZone: (zoneId: string) => void;
  onDeleteZone: (zoneId: string) => void;
  onInspectZone: (scope: ActiveScope) => void;
}

export function ZonesView({
  state,
  timeUnit,
  onAddZone,
  onEditZone,
  onToggleZone,
  onDuplicateZone,
  onDeleteZone,
  onInspectZone,
}: ZonesViewProps) {
  const asteroidId =
    state.scope.type === 'colony' ? state.asteroids[0]?.id ?? '' : state.scope.asteroidId;
  const zones = useMemo(
    () => state.zones.filter((z) => z.asteroidId === asteroidId),
    [state.zones, asteroidId]
  );

  // Pełny bilans asteroidy, żeby każda karta widziała transfery ← z / → do innych stref!
  const asteroidResult = useMemo(
    () => calculateBalance(state, { type: 'asteroid', asteroidId }),
    [state, asteroidId]
  );

  const [tagFilter, setTagFilter] = useState<ZoneTag | 'all'>('all');
  // Domyślnie zaznacz wszystkie farmy (jeśli są >=2), żeby użytkownik od razu zobaczył porównanie 3 farm!
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    const farms = zones.filter((z) => z.tag === 'farms').map((z) => z.id);
    if (farms.length >= 2) return farms;
    return zones.slice(0, Math.min(3, zones.length)).map((z) => z.id);
  });

  const validSelectedIds = useMemo(
    () => selectedIds.filter((id) => zones.some((z) => z.id === id)),
    [selectedIds, zones]
  );

  const availableTags = useMemo(
    () => Array.from(new Set(zones.map((z) => z.tag))) as ZoneTag[],
    [zones]
  );

  const visibleZones = useMemo(
    () => (tagFilter === 'all' ? zones : zones.filter((z) => z.tag === tagFilter)),
    [zones, tagFilter]
  );

  const combinedResult = useMemo(() => {
    if (validSelectedIds.length === 0) return null;
    return calculateBalance(state, {
      type: 'zones',
      asteroidId,
      zoneIds: validSelectedIds,
    });
  }, [state, asteroidId, validSelectedIds]);

  const toggleSelect = (zoneId: string) => {
    setSelectedIds((prev) =>
      prev.includes(zoneId) ? prev.filter((id) => id !== zoneId) : [...prev, zoneId]
    );
  };

  const selectGroup = (tag: ZoneTag) => {
    setTagFilter(tag);
    setSelectedIds(zones.filter((z) => z.tag === tag).map((z) => z.id));
  };

  // Dane do wykresu porównawczego (skumulowane słupki zużycia i produkcji dla zaznaczonych stref)
  const comparisonData = useMemo(() => {
    if (validSelectedIds.length === 0) return { consumedChart: [], producedChart: [], selectedZones: [] };
    const selectedZones = zones.filter((z) => validSelectedIds.includes(z.id));
    const resIdsCons = new Set<string>();
    const resIdsProd = new Set<string>();
    for (const z of selectedZones) {
      const s = asteroidResult.zoneSummaries[z.id];
      if (!s) continue;
      Object.entries(s.consumedByResource).forEach(([rId, v]) => {
        if (v > 1e-6 && rId !== 'heat') resIdsCons.add(rId);
      });
      Object.entries(s.producedByResource).forEach(([rId, v]) => {
        if (v > 1e-6 && rId !== 'heat') resIdsProd.add(rId);
      });
    }

    const buildRows = (resIds: Set<string>, field: 'consumedByResource' | 'producedByResource') =>
      Array.from(resIds)
        .map((rId) => {
          const def = getResourceDef(rId);
          const mult =
            def.unit === 'mass'
              ? timeUnit === 'cycle'
                ? 0.6 // g/s * 600 / 1000 = kg/cykl
                : 1
              : def.unit === 'kcal'
                ? timeUnit === 'cycle'
                  ? 600
                  : 1
                : 1;
          const unitLbl =
            def.unit === 'mass'
              ? timeUnit === 'cycle'
                ? 'kg'
                : 'g/s'
              : def.unit === 'kcal'
                ? timeUnit === 'cycle'
                  ? 'kcal'
                  : 'kcal/s'
                : def.unit === 'power'
                  ? 'W'
                  : 'szt.';
          const row: Record<string, string | number> = {
            name: `${def.symbol} (${unitLbl})`,
            resourceId: rId,
          };
          let total = 0;
          for (const z of selectedZones) {
            const val = (asteroidResult.zoneSummaries[z.id]?.[field][rId] ?? 0) * mult;
            const rounded = Number(val.toFixed(1));
            row[z.id] = rounded;
            total += rounded;
          }
          row._total = total;
          return row;
        })
        .filter((r) => Number(r._total) > 0)
        .sort((a, b) => Number(b._total) - Number(a._total))
        .slice(0, 6);

    return {
      selectedZones,
      consumedChart: buildRows(resIdsCons, 'consumedByResource'),
      producedChart: buildRows(resIdsProd, 'producedByResource'),
    };
  }, [validSelectedIds, zones, asteroidResult, timeUnit]);

  const activeAstName =
    state.asteroids.find((a) => a.id === asteroidId)?.name ?? 'Asteroida';

  return (
    <div className="space-y-4">
      {/* Nagłówek i filtry grup */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-[var(--text)]">
            Obszary i porównania · {activeAstName}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Twórz własne strefy (np. 3 farmy), porównuj ich zużycie osobno i zaznaczaj kilka naraz, aby zobaczyć łączną sumę.
          </p>
        </div>
        <button type="button" id="btn-new-zone" className="hud-btn hud-btn-primary" onClick={onAddZone}>
          <Plus size={15} />
          Nowy obszar
        </button>
      </div>

      {/* Pigułki grup */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTagFilter('all')}
          className={`hud-pill ${tagFilter === 'all' ? 'hud-pill-active' : ''}`}
        >
          Wszystkie ({zones.length})
        </button>
        {availableTags.map((tag) => {
          const count = zones.filter((z) => z.tag === tag).length;
          const active = tagFilter === tag;
          return (
            <button
              key={tag}
              type="button"
              id={`zone-tag-pill-${tag}`}
              onClick={() => selectGroup(tag)}
              className={`hud-pill ${active ? 'hud-pill-active' : ''}`}
              title="Filtruje i zaznacza wszystkie obszary z tej grupy do sumowania"
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ background: ZONE_TAG_META[tag].color }}
              />
              {ZONE_TAG_META[tag].labelPl} ({count})
            </button>
          );
        })}
        {validSelectedIds.length > 0 && (
          <button
            type="button"
            className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text)] ml-2 cursor-pointer underline underline-offset-2"
            onClick={() => setSelectedIds([])}
          >
            Odznacz ({validSelectedIds.length})
          </button>
        )}
      </div>

      {/* Panel SUMY zaznaczonych obszarów */}
      {combinedResult && validSelectedIds.length > 0 && (
        <section
          className="hud-panel p-4 space-y-4 border-[rgba(56,189,248,0.3)]"
          aria-label="Suma zaznaczonych obszarów"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[var(--text)] flex items-center gap-2">
                Suma zaznaczonych ({validSelectedIds.length})
                <span className="text-[11px] font-normal text-[var(--text-muted)]">
                  · {comparisonData.selectedZones.map((z) => z.name).join(', ')}
                </span>
              </h2>
            </div>
            <button
              type="button"
              className="hud-btn hud-btn-primary !py-1.5"
              onClick={() =>
                onInspectZone({ type: 'zones', asteroidId, zoneIds: validSelectedIds })
              }
            >
              <Eye size={13} />
              Otwórz w tabeli Bilans
            </button>
          </div>

          {/* Kafelki sumy Wejścia / Wyjścia */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)]">
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-dim)] font-semibold mb-2">
                Łączne wejścia (zużycie razem)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {combinedResult.activeResourceIds
                  .map((id) => combinedResult.resources[id]!)
                  .filter((r) => r.consumedPerSec > 1e-6)
                  .sort((a, b) => b.consumedPerSec - a.consumedPerSec)
                  .map((r) => {
                    const def = getResourceDef(r.resourceId);
                    return (
                      <span
                        key={r.resourceId}
                        className="inline-flex items-center gap-1.5 text-xs font-mono-num px-2 py-1 rounded-md bg-[var(--red-soft)] text-[#fecaca] border border-[rgba(239,68,68,0.28)]"
                      >
                        <span className="font-sans text-[11px] text-[var(--text-muted)]">
                          {def.symbol}
                        </span>
                        -{r.resourceId === 'power'
                          ? formatWatts(r.consumedPerSec)
                          : formatRate(r.consumedPerSec, def.unit, timeUnit, { compact: true }).fullText}
                      </span>
                    );
                  })}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)]">
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-dim)] font-semibold mb-2">
                Łączne wyjścia (produkcja razem)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {combinedResult.activeResourceIds
                  .map((id) => combinedResult.resources[id]!)
                  .filter((r) => r.producedPerSec > 1e-6)
                  .sort((a, b) => b.producedPerSec - a.producedPerSec)
                  .map((r) => {
                    const def = getResourceDef(r.resourceId);
                    return (
                      <span
                        key={r.resourceId}
                        className="inline-flex items-center gap-1.5 text-xs font-mono-num px-2 py-1 rounded-md bg-[var(--green-soft)] text-[#bbf7d0] border border-[rgba(34,197,94,0.28)]"
                      >
                        <span className="font-sans text-[11px] text-[var(--text-muted)]">
                          {def.symbol}
                        </span>
                        +{r.resourceId === 'power'
                          ? formatWatts(r.producedPerSec)
                          : formatRate(r.producedPerSec, def.unit, timeUnit, { compact: true }).fullText}
                      </span>
                    );
                  })}
              </div>
            </div>
          </div>

          {/* Wykresy porównawcze skumulowane */}
          {comparisonData.selectedZones.length >= 2 &&
            (comparisonData.consumedChart.length > 0 || comparisonData.producedChart.length > 0) && (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 pt-1">
                {comparisonData.consumedChart.length > 0 && (
                  <div className="h-56">
                    <div className="text-xs font-semibold text-[var(--text-muted)] mb-2">
                      Porównanie zużycia (kto ile pobiera razem)
                    </div>
                    <ResponsiveContainer width="100%" height="88%">
                      <BarChart
                        data={comparisonData.consumedChart}
                        layout="vertical"
                        margin={{ left: 10, right: 16, top: 4, bottom: 4 }}
                      >
                        <XAxis type="number" stroke="#66798e" fontSize={11} />
                        <YAxis
                          type="category"
                          dataKey="name"
                          stroke="#8ea1b5"
                          fontSize={11}
                          width={96}
                        />
                        <Tooltip
                          contentStyle={{
                            background: '#141d27',
                            border: '1px solid #33465a',
                            borderRadius: 8,
                            fontSize: 12,
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        {comparisonData.selectedZones.map((z) => (
                          <Bar
                            key={z.id}
                            dataKey={z.id}
                            name={z.name}
                            stackId="a"
                            fill={z.color}
                            radius={[0, 3, 3, 0]}
                          />
                        ))}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                {comparisonData.producedChart.length > 0 && (
                  <div className="h-56">
                    <div className="text-xs font-semibold text-[var(--text-muted)] mb-2">
                      Porównanie produkcji (kto ile daje razem)
                    </div>
                    <ResponsiveContainer width="100%" height="88%">
                      <BarChart
                        data={comparisonData.producedChart}
                        layout="vertical"
                        margin={{ left: 10, right: 16, top: 4, bottom: 4 }}
                      >
                        <XAxis type="number" stroke="#66798e" fontSize={11} />
                        <YAxis
                          type="category"
                          dataKey="name"
                          stroke="#8ea1b5"
                          fontSize={11}
                          width={96}
                        />
                        <Tooltip
                          contentStyle={{
                            background: '#141d27',
                            border: '1px solid #33465a',
                            borderRadius: 8,
                            fontSize: 12,
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        {comparisonData.selectedZones.map((z) => (
                          <Bar
                            key={z.id}
                            dataKey={z.id}
                            name={z.name}
                            stackId="b"
                            fill={z.color}
                            radius={[0, 3, 3, 0]}
                          />
                        ))}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            )}
        </section>
      )}

      {/* Siatka kart pojedynczych obszarów */}
      {zones.length === 0 ? (
        <div className="hud-panel p-10 text-center space-y-3">
          <div className="text-sm font-bold text-[var(--text)]">
            Brak obszarów na tej asteroidzie
          </div>
          <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
            Utwórz własne obszary (np. Farma #1, Farma #2, Kuchnia, SPOM), aby osobno liczyć ich wejścia/wyjścia i porównywać je razem.
          </p>
          <button type="button" className="hud-btn hud-btn-primary" onClick={onAddZone}>
            <Plus size={14} /> Utwórz pierwszy obszar
          </button>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {visibleZones.map((zone) => {
          const summary = asteroidResult.zoneSummaries[zone.id];
          const checked = validSelectedIds.includes(zone.id);
          const inputsList = summary
            ? Object.entries(summary.consumedByResource).filter(([rId, v]) => v > 1e-6 && rId !== 'heat')
            : [];
          const outputsList = summary
            ? Object.entries(summary.producedByResource).filter(([rId, v]) => v > 1e-6 && rId !== 'heat')
            : [];

          return (
            <article
              key={zone.id}
              className={`hud-card p-4 flex flex-col gap-3 ${
                checked ? 'ring-1 ring-[rgba(56,189,248,0.5)]' : ''
              } ${!zone.enabled ? 'opacity-55' : ''}`}
            >
              {/* Góra karty */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleSelect(zone.id)}
                    className="mt-0.5 text-[var(--text-muted)] hover:text-[var(--cyan)] cursor-pointer shrink-0"
                    title="Zaznacz do sumy obszarów"
                    aria-label={`Zaznacz ${zone.name}`}
                  >
                    {checked ? (
                      <CheckSquare size={17} className="text-[var(--cyan)]" />
                    ) : (
                      <Square size={17} />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ background: zone.color }}
                      />
                      <h3 className="text-sm font-bold text-[var(--text)] truncate">{zone.name}</h3>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-[var(--text-dim)]">
                      <span>{ZONE_TAG_META[zone.tag].labelPl}</span>
                      <span>·</span>
                      <span className="font-mono-num">{summary?.entryCount ?? 0} pozycji</span>
                    </div>
                  </div>
                </div>

                {/* Szybkie akcje */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleZone(zone.id)}
                    className={`hud-btn !p-1.5 ${
                      zone.enabled ? '!text-[#86efac]' : '!text-[var(--amber)]'
                    }`}
                    title={zone.enabled ? 'Wyłącz strefę tymczasowo' : 'Włącz strefę'}
                  >
                    <Power size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicateZone(zone.id)}
                    className="hud-btn !p-1.5"
                    title="Duplikuj obszar (wraz z zawartością)"
                  >
                    <Copy size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditZone(zone)}
                    className="hud-btn !p-1.5"
                    title="Edytuj nazwę, grupę i kolor"
                  >
                    <Edit3 size={13} />
                  </button>
                  {zones.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteZone(zone.id)}
                      className="hud-btn !p-1.5 hover:!text-[#fca5a5]"
                      title="Usuń obszar"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>

              {/* Energia & ciepło strefy */}
              {summary && (
                <div className="flex items-center gap-3 text-[11px] font-mono-num text-[var(--text-muted)] border-y border-[var(--border)] py-1.5">
                  <span>
                    Moc:{' '}
                    <strong
                      className={
                        summary.powerNetW >= 0 ? 'text-[#86efac]' : 'text-[#fde68a]'
                      }
                    >
                      {formatWatts(summary.powerNetW, true)}
                    </strong>
                  </span>
                  <span>
                    Ciepło:{' '}
                    <strong
                      className={
                        summary.heatNetDtuPerSec > 0 ? 'text-[#fda4af]' : 'text-[#7dd3fc]'
                      }
                    >
                      {formatHeatPerSec(summary.heatNetDtuPerSec, true)}
                    </strong>
                  </span>
                </div>
              )}

              {/* Wejścia z etykietą źródła (← z Farma #1 / ← ze złoża) */}
              <div className="space-y-1.5 flex-1">
                {inputsList.length > 0 && (
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-[var(--text-dim)] font-semibold mb-1">
                      Wejścia (pobiera)
                    </div>
                    <div className="space-y-1">
                      {inputsList.slice(0, 4).map(([rId, val]) => {
                        const def = getResourceDef(rId);
                        const inLink = summary?.incomingLinks.find((l) => l.resourceId === rId);
                        const hasLocal = summary?.localLoops.some((l) => l.resourceId === rId);
                        return (
                          <div key={rId} className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate text-[var(--text-muted)]">
                              <span className="font-semibold text-[var(--text)]">{def.namePl}</span>
                              {inLink ? (
                                <span className="ml-1 text-[10px] text-[#fcd34d]">
                                  <ArrowLeftRight size={9} className="inline mr-0.5" />z {inLink.fromZoneName}
                                </span>
                              ) : hasLocal ? (
                                <span className="ml-1 text-[10px] text-[#7dd3fc]">
                                  <RotateCcw size={9} className="inline mr-0.5" />lokalnie
                                </span>
                              ) : rId !== 'power' ? (
                                <span className="ml-1 text-[10px] text-[var(--text-dim)]">
                                  ← ze złoża
                                </span>
                              ) : null}
                            </span>
                            <span className="font-mono-num text-[#fca5a5] shrink-0">
                              -{formatRate(val, def.unit, timeUnit, { compact: true }).fullText}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {outputsList.length > 0 && (
                  <div className="pt-1">
                    <div className="text-[10px] uppercase tracking-wider text-[var(--text-dim)] font-semibold mb-1">
                      Wyjścia (oddaje)
                    </div>
                    <div className="space-y-1">
                      {outputsList.slice(0, 4).map(([rId, val]) => {
                        const def = getResourceDef(rId);
                        const outLink = summary?.outgoingLinks.find((l) => l.resourceId === rId);
                        const hasLocal = summary?.localLoops.some((l) => l.resourceId === rId);
                        return (
                          <div key={rId} className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate text-[var(--text-muted)]">
                              <span className="font-semibold text-[var(--text)]">{def.namePl}</span>
                              {outLink ? (
                                <span className="ml-1 text-[10px] text-[#fcd34d]">
                                  → do {outLink.toZoneName}
                                </span>
                              ) : hasLocal ? (
                                <span className="ml-1 text-[10px] text-[#7dd3fc]">
                                  <RotateCcw size={9} className="inline mr-0.5" />lokalnie
                                </span>
                              ) : (
                                <span className="ml-1 text-[10px] text-[var(--text-dim)]">
                                  → nadwyżka
                                </span>
                              )}
                            </span>
                            <span className="font-mono-num text-[#86efac] shrink-0">
                              +{formatRate(val, def.unit, timeUnit, { compact: true }).fullText}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {inputsList.length === 0 && outputsList.length === 0 && (
                  <div className="text-xs text-[var(--text-dim)] italic py-2">
                    Strefa jest pusta — dodaj budynki, rośliny lub Duplikantów.
                  </div>
                )}
              </div>

              <button
                type="button"
                className="hud-btn w-full !py-1.5 text-xs"
                onClick={() =>
                  onInspectZone({ type: 'zones', asteroidId: zone.asteroidId, zoneIds: [zone.id] })
                }
              >
                <Eye size={13} />
                Pokaż bilans tej strefy
              </button>
            </article>
          );
        })}
      </div>
      )}
    </div>
  );
}

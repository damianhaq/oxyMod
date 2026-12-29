import { Plus, Minus, Trash2, Power, Wrench, Sprout, Flame } from 'lucide-react';
import type { ColonyEntry, ColonyState, EntryKind } from '../types/oni';
import { getCatalogEntry } from '../data/catalog';
import { DLC_META, getResourceDef, RESOURCES } from '../data/resources';
import { getGeyserAverageRatePerSec, resolveEntryFlows } from '../engine/calculator';
import { formatRate } from '../engine/units';

interface EntriesViewProps {
  title: string;
  subtitle: string;
  kinds: EntryKind[];
  state: ColonyState;
  onOpenPicker: () => void;
  onOpenCustomModal?: () => void;
  onUpdateEntry: (entryId: string, patch: Partial<ColonyEntry>) => void;
  onDeleteEntry: (entryId: string) => void;
}

export function EntriesView({
  title,
  subtitle,
  kinds,
  state,
  onOpenPicker,
  onOpenCustomModal,
  onUpdateEntry,
  onDeleteEntry,
}: EntriesViewProps) {
  const asteroidId =
    state.scope.type === 'colony' ? null : state.scope.asteroidId;
  const scopedEntries = state.entries.filter((e) => {
    if (!kinds.includes(e.kind)) return false;
    if (state.scope.type === 'colony') return true;
    if (e.asteroidId !== asteroidId) return false;
    if (state.scope.type === 'zones') return state.scope.zoneIds.includes(e.zoneId);
    if (state.scope.type === 'tag') {
      const z = state.zones.find((item) => item.id === e.zoneId);
      return z?.tag === state.scope.tag;
    }
    return true;
  });

  const geyserResources = RESOURCES.filter(
    (r) => r.category === 'liquid' || r.category === 'gas' || r.category === 'solid'
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-[var(--text)]">{title}</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">{subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onOpenCustomModal && (
            <button type="button" id="btn-custom-entry" className="hud-btn" onClick={onOpenCustomModal}>
              <Wrench size={14} />
              + Własny wpis
            </button>
          )}
          <button type="button" id="btn-open-picker" className="hud-btn hud-btn-primary" onClick={onOpenPicker}>
            <Plus size={15} />
            Dodaj z katalogu
          </button>
        </div>
      </div>

      {scopedEntries.length === 0 ? (
        <div className="hud-panel p-10 text-center space-y-3">
          <div className="text-sm font-medium text-[var(--text)]">
            Brak wpisów w tej sekcji dla aktualnego zakresu
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            Dodaj element z katalogu albo zmień zakres (górny pasek).
          </p>
          <button type="button" className="hud-btn hud-btn-primary" onClick={onOpenPicker}>
            <Plus size={14} />
            Dodaj pierwszy wpis
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {scopedEntries.map((entry) => {
            const catalog = getCatalogEntry(entry.catalogId, state.customCatalog);
            const resolved = resolveEntryFlows(entry, state);
            const astZones = state.zones.filter((z) => z.asteroidId === entry.asteroidId);
            const dlcMeta = catalog ? DLC_META[catalog.dlc] : null;
            const geyserAvg = entry.kind === 'geyser' ? getGeyserAverageRatePerSec(entry) : 0;

            return (
              <article
                key={entry.id}
                className={`hud-card p-4 space-y-3 ${!entry.enabled ? 'opacity-50' : ''}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  {/* Tytuł + DLC */}
                  <div className="min-w-[200px] flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-[var(--text)]">{resolved.namePl}</h3>
                      {state.settings.nameMode === 'pl_en' && catalog && (
                        <span className="text-xs text-[var(--text-dim)]">{catalog.nameEn}</span>
                      )}
                      {dlcMeta && catalog?.dlc !== 'base' && (
                        <span
                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded border border-[rgba(255,255,255,0.12)]"
                          style={{ color: dlcMeta.color, background: `${dlcMeta.color}18` }}
                        >
                          {dlcMeta.shortLabel}
                        </span>
                      )}
                      {catalog?.verified === false && (
                        <span
                          className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--amber-soft)] text-[#fcd34d]"
                          title="Wartość przybliżona — możesz ją dopasować przez własny wpis"
                        >
                          ≈ szac.
                        </span>
                      )}
                    </div>
                    {catalog?.descriptionPl && (
                      <p className="text-[11px] text-[var(--text-dim)] mt-0.5">{catalog.descriptionPl}</p>
                    )}
                  </div>

                  {/* Kontrolki ilości + włącznik + usuń */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      className="hud-btn !p-1.5"
                      onClick={() => onUpdateEntry(entry.id, { count: Math.max(0, entry.count - 1) })}
                    >
                      <Minus size={13} />
                    </button>
                    <input
                      type="number"
                      min={0}
                      step={entry.kind === 'plant' ? 1 : 1}
                      value={entry.count}
                      onChange={(e) =>
                        onUpdateEntry(entry.id, { count: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="hud-input w-16 text-center py-1 text-sm font-mono-num font-bold"
                    />
                    <button
                      type="button"
                      className="hud-btn !p-1.5"
                      onClick={() => onUpdateEntry(entry.id, { count: entry.count + 1 })}
                    >
                      <Plus size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateEntry(entry.id, { enabled: !entry.enabled })}
                      className={`hud-btn !p-1.5 ${
                        entry.enabled ? '!text-[#86efac]' : '!text-[var(--amber)]'
                      }`}
                      title={entry.enabled ? 'Wyłącz tymczasowo' : 'Włącz'}
                    >
                      <Power size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      className="hud-btn !p-1.5 hover:!text-[#fca5a5]"
                      title="Usuń wpis"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {/* Parametry: Obszar, Uptime, Receptura, Tune-Up / Dzika / Oswojona */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-[var(--text-dim)] mb-1">
                      Obszar
                    </label>
                    <select
                      value={entry.zoneId}
                      onChange={(e) => onUpdateEntry(entry.id, { zoneId: e.target.value })}
                      className="hud-select w-full px-2.5 py-1.5 text-xs"
                    >
                      {astZones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {entry.kind !== 'geyser' && (
                    <div>
                      <div className="flex justify-between text-[10px] uppercase tracking-wider text-[var(--text-dim)] mb-1">
                        <span>Aktywność (uptime)</span>
                        <span className="font-mono-num text-[var(--text)] font-semibold">
                          {Math.round(entry.uptimePct)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={entry.uptimePct}
                        onChange={(e) =>
                          onUpdateEntry(entry.id, { uptimePct: Number(e.target.value) })
                        }
                        className="hud-range w-full mt-1.5"
                      />
                    </div>
                  )}

                  {catalog?.recipes && catalog.recipes.length > 0 && (
                    <div className="sm:col-span-2 lg:col-span-1">
                      <label className="block text-[10px] uppercase tracking-wider text-[var(--text-dim)] mb-1">
                        Receptura / paliwo
                      </label>
                      <select
                        value={entry.recipeId ?? catalog.recipes[0]!.id}
                        onChange={(e) => onUpdateEntry(entry.id, { recipeId: e.target.value })}
                        className="hud-select w-full px-2.5 py-1.5 text-xs"
                      >
                        {catalog.recipes.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.namePl}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {catalog?.supportsTuneUp && (
                    <div className="flex items-end">
                      <label className="inline-flex items-center gap-2 cursor-pointer px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-accent)] w-full">
                        <input
                          type="checkbox"
                          checked={Boolean(entry.tuneUp)}
                          onChange={(e) => onUpdateEntry(entry.id, { tuneUp: e.target.checked })}
                          className="accent-[#38bdf8] w-3.5 h-3.5"
                        />
                        <span className="text-[11px]">Tune-Up (+50% W)</span>
                      </label>
                    </div>
                  )}

                  {entry.kind === 'plant' && (
                    <>
                      <div className="flex items-end">
                        <label className="inline-flex items-center gap-2 cursor-pointer px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-accent)] w-full">
                          <input
                            type="checkbox"
                            checked={entry.domesticated !== false}
                            onChange={(e) =>
                              onUpdateEntry(entry.id, { domesticated: e.target.checked })
                            }
                            className="accent-[#22c55e] w-3.5 h-3.5"
                          />
                          <Sprout size={12} className="text-[#22c55e]" />
                          <span className="text-[11px]">
                            {entry.domesticated !== false ? 'Udomowiona' : 'Dzika (4× wolniej, 0 zużycia)'}
                          </span>
                        </label>
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-[var(--text-dim)] mb-1">
                          Mnożnik wzrostu
                        </label>
                        <select
                          value={entry.growthMultiplier ?? 1}
                          onChange={(e) =>
                            onUpdateEntry(entry.id, { growthMultiplier: Number(e.target.value) })
                          }
                          className="hud-select w-full px-2.5 py-1.5 text-xs"
                        >
                          <option value={1}>×1,0 (standard)</option>
                          <option value={1.5}>×1,5 (Grubgrub Rub)</option>
                          <option value={2}>×2,0 (Nawóz mikroelementowy)</option>
                        </select>
                      </div>
                    </>
                  )}

                  {entry.kind === 'critter' && (
                    <div className="flex items-end">
                      <label className="inline-flex items-center gap-2 cursor-pointer px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-accent)] w-full">
                        <input
                          type="checkbox"
                          checked={entry.tamed !== false}
                          onChange={(e) => onUpdateEntry(entry.id, { tamed: e.target.checked })}
                          className="accent-[#f59e0b] w-3.5 h-3.5"
                        />
                        <span className="text-[11px]">
                          {entry.tamed !== false ? 'Oswojone (100%)' : 'Dzikie (25%)'}
                        </span>
                      </label>
                    </div>
                  )}
                </div>

                {/* Specjalne pola analizatora gejzera */}
                {entry.kind === 'geyser' && entry.geyserParams && (
                  <div className="p-3 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
                    <div>
                      <label className="block text-[10px] text-[var(--text-dim)] mb-1">Zasób</label>
                      <select
                        value={entry.geyserParams.resourceId}
                        onChange={(e) =>
                          onUpdateEntry(entry.id, {
                            geyserParams: { ...entry.geyserParams!, resourceId: e.target.value },
                          })
                        }
                        className="hud-select w-full px-2 py-1 text-xs"
                      >
                        {geyserResources.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.namePl}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--text-dim)] mb-1">Erupcja (g/s)</label>
                      <input
                        type="number"
                        min={0}
                        value={entry.geyserParams.eruptionRatePerSec}
                        onChange={(e) =>
                          onUpdateEntry(entry.id, {
                            geyserParams: {
                              ...entry.geyserParams!,
                              eruptionRatePerSec: Math.max(0, Number(e.target.value) || 0),
                            },
                          })
                        }
                        className="hud-input w-full px-2 py-1 text-xs font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--text-dim)] mb-1">Aktywna (s)</label>
                      <input
                        type="number"
                        min={1}
                        value={entry.geyserParams.eruptionActiveSec}
                        onChange={(e) =>
                          onUpdateEntry(entry.id, {
                            geyserParams: {
                              ...entry.geyserParams!,
                              eruptionActiveSec: Math.max(0, Number(e.target.value) || 0),
                            },
                          })
                        }
                        className="hud-input w-full px-2 py-1 text-xs font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--text-dim)] mb-1">Okres (s)</label>
                      <input
                        type="number"
                        min={1}
                        value={entry.geyserParams.eruptionTotalSec}
                        onChange={(e) =>
                          onUpdateEntry(entry.id, {
                            geyserParams: {
                              ...entry.geyserParams!,
                              eruptionTotalSec: Math.max(1, Number(e.target.value) || 1),
                            },
                          })
                        }
                        className="hud-input w-full px-2 py-1 text-xs font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--text-dim)] mb-1">Aktywne cykle</label>
                      <input
                        type="number"
                        min={1}
                        value={entry.geyserParams.activeCycles}
                        onChange={(e) =>
                          onUpdateEntry(entry.id, {
                            geyserParams: {
                              ...entry.geyserParams!,
                              activeCycles: Math.max(0, Number(e.target.value) || 0),
                            },
                          })
                        }
                        className="hud-input w-full px-2 py-1 text-xs font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-[var(--text-dim)] mb-1">Okres (cykle)</label>
                      <input
                        type="number"
                        min={1}
                        value={entry.geyserParams.dormancyTotalCycles}
                        onChange={(e) =>
                          onUpdateEntry(entry.id, {
                            geyserParams: {
                              ...entry.geyserParams!,
                              dormancyTotalCycles: Math.max(1, Number(e.target.value) || 1),
                            },
                          })
                        }
                        className="hud-input w-full px-2 py-1 text-xs font-mono-num"
                      />
                    </div>
                    <div className="col-span-full flex items-center gap-2 text-[11px] text-[#7dd3fc] pt-1">
                      <Flame size={12} />
                      <span>
                        Długoterminowa średnia (z uwzględnieniem dormancji):{' '}
                        <strong className="font-mono-num">
                          +{formatRate(geyserAvg * entry.count, getResourceDef(entry.geyserParams.resourceId).unit, state.settings.timeUnit).fullText}
                        </strong>
                      </span>
                    </div>
                  </div>
                )}

                {/* Szybki podgląd wejść i wyjść wpisu */}
                <div className="pt-2 border-t border-[var(--border)] flex flex-wrap gap-1.5">
                  {resolved.inputs.map((inp, idx) => {
                    const def = getResourceDef(inp.resourceId);
                    return (
                      <span
                        key={`${inp.resourceId}-in-${idx}`}
                        className="text-[11px] font-mono-num px-2 py-0.5 rounded bg-[var(--red-soft)] text-[#fecaca]"
                      >
                        {def.symbol} -{formatRate(inp.ratePerSec, def.unit, state.settings.timeUnit, { compact: true }).fullText}
                      </span>
                    );
                  })}
                  {resolved.outputs.map((out, idx) => {
                    const def = getResourceDef(out.resourceId);
                    return (
                      <span
                        key={`${out.resourceId}-out-${idx}`}
                        className="text-[11px] font-mono-num px-2 py-0.5 rounded bg-[var(--green-soft)] text-[#bbf7d0]"
                      >
                        {def.symbol} +{formatRate(out.ratePerSec, def.unit, state.settings.timeUnit, { compact: true }).fullText}
                      </span>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

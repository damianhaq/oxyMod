import { useMemo, useState } from 'react';
import {
  Search,
  ArrowLeftRight,
  RotateCcw,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
  Minus,
} from 'lucide-react';
import type {
  CalculationResult,
  NameDisplayMode,
  ResourceCategory,
  TimeDisplayUnit,
} from '../types/oni';
import { CATEGORY_META, getResourceDef } from '../data/resources';
import {
  formatCyclesRemaining,
  formatPercent,
  formatRate,
  stockBaseToInput,
  stockInputToBase,
  stockUnitLabel,
} from '../engine/units';

interface ResourceBalanceTableProps {
  result: CalculationResult;
  timeUnit: TimeDisplayUnit;
  nameMode: NameDisplayMode;
  selectedResourceId: string | null;
  categoryFilter: ResourceCategory | 'all';
  statusFilter: 'all' | 'active' | 'deficit' | 'intermediate';
  searchQuery: string;
  onSelectResource: (resourceId: string) => void;
  onChangeCategory: (cat: ResourceCategory | 'all') => void;
  onChangeStatus: (st: 'all' | 'active' | 'deficit' | 'intermediate') => void;
  onChangeSearch: (q: string) => void;
  onSetStock: (resourceId: string, baseAmount: number | undefined) => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}

const CAT_ORDER: Array<ResourceCategory | 'all'> = [
  'all',
  'gas',
  'liquid',
  'solid',
  'food',
  'power',
  'heat',
];

export function ResourceBalanceTable({
  result,
  timeUnit,
  nameMode,
  selectedResourceId,
  categoryFilter,
  statusFilter,
  searchQuery,
  onSelectResource,
  onChangeCategory,
  onChangeStatus,
  onChangeSearch,
  onSetStock,
  searchInputRef,
}: ResourceBalanceTableProps) {
  const [editingStockId, setEditingStockId] = useState<string | null>(null);
  const [stockDraft, setStockDraft] = useState('');

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return result.activeResourceIds
      .map((id) => ({
        def: getResourceDef(id),
        summary: result.resources[id]!,
      }))
      .filter(({ def, summary }) => {
        if (categoryFilter !== 'all' && def.category !== categoryFilter) return false;
        if (statusFilter === 'deficit' && summary.status !== 'deficit') return false;
        if (
          statusFilter === 'intermediate' &&
          summary.role !== 'intermediate_cross' &&
          summary.role !== 'intermediate_same'
        ) {
          return false;
        }
        if (q) {
          const hay = `${def.namePl} ${def.nameEn} ${def.symbol}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // Najpierw deficyty (wg najkrótszego zapasu), potem półprodukty, potem reszta
        const score = (s: typeof a.summary) => {
          if (s.status === 'deficit') return s.cyclesRemaining !== undefined ? -1000 + s.cyclesRemaining : -100;
          if (s.role === 'intermediate_cross') return 0;
          if (s.role === 'intermediate_same') return 10;
          return 20;
        };
        const ds = score(a.summary) - score(b.summary);
        if (ds !== 0) return ds;
        return a.def.namePl.localeCompare(b.def.namePl, 'pl');
      });
  }, [result, categoryFilter, statusFilter, searchQuery]);

  const startStockEdit = (resourceId: string) => {
    const def = getResourceDef(resourceId);
    const current = result.resources[resourceId]?.stockBase;
    setEditingStockId(resourceId);
    setStockDraft(current !== undefined ? String(Math.round(stockBaseToInput(current, def.unit))) : '');
  };

  const commitStockEdit = (resourceId: string) => {
    const def = getResourceDef(resourceId);
    const parsed = Number(stockDraft.replace(',', '.').trim());
    if (!stockDraft.trim() || Number.isNaN(parsed) || parsed < 0) {
      onSetStock(resourceId, undefined);
    } else {
      onSetStock(resourceId, stockInputToBase(parsed, def.unit));
    }
    setEditingStockId(null);
  };

  return (
    <div className="hud-panel overflow-hidden flex flex-col">
      {/* Pasek filtrów */}
      <div className="p-3 border-b border-[var(--border)] flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {CAT_ORDER.map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onChangeCategory(cat)}
                  className={`hud-pill ${active ? 'hud-pill-active' : ''}`}
                >
                  {cat === 'all' ? 'Wszystkie' : CATEGORY_META[cat].shortLabel}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-56">
            <Search
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-dim)]"
            />
            <input
              ref={searchInputRef}
              id="input-search-resources"
              type="text"
              value={searchQuery}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder="Szukaj zasobu... (/)"
              className="hud-input w-full pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
        </div>

        {/* Filtry statusu & półproduktów */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            id="filter-status-active"
            onClick={() => onChangeStatus('active')}
            className={`hud-pill !py-1 ${statusFilter === 'active' ? 'hud-pill-active' : ''}`}
          >
            Aktywne ({result.activeResourceIds.length})
          </button>
          <button
            type="button"
            id="filter-status-deficit"
            onClick={() => onChangeStatus('deficit')}
            className={`hud-pill !py-1 ${
              statusFilter === 'deficit'
                ? '!bg-[var(--red-soft)] !border-[rgba(239,68,68,0.5)] !text-[#fecaca]'
                : ''
            }`}
          >
            <AlertTriangle size={12} className="text-[var(--red)]" />
            Deficyty ({result.deficitIds.length})
          </button>
          <button
            type="button"
            id="filter-status-intermediate"
            onClick={() => onChangeStatus('intermediate')}
            className={`hud-pill !py-1 ${
              statusFilter === 'intermediate'
                ? '!bg-[var(--amber-soft)] !border-[rgba(245,158,11,0.5)] !text-[#fde68a]'
                : ''
            }`}
          >
            <ArrowLeftRight size={12} className="text-[var(--amber)]" />
            Półprodukty ({result.intermediateIds.length})
          </button>
        </div>
      </div>

      {/* Główna 5-kolumnowa tabela */}
      {rows.length === 0 ? (
        <div className="py-12 px-4 text-center">
          <div className="text-sm font-medium text-[var(--text)]">
            Brak zasobów pasujących do wybranych filtrów
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Zmień filtr kategorii lub dodaj budynki/Duplikantów w bocznym menu.
          </p>
          <button
            type="button"
            className="hud-btn hud-btn-primary mt-3"
            onClick={() => {
              onChangeCategory('all');
              onChangeStatus('active');
              onChangeSearch('');
            }}
          >
            Pokaż wszystkie aktywne zasoby
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border)] text-[11px] uppercase tracking-wider text-[var(--text-dim)] bg-[var(--bg-accent)]">
                <th className="py-2.5 px-3 font-semibold">Zasób</th>
                <th className="py-2.5 px-2.5 font-semibold text-right whitespace-nowrap">Produkcja</th>
                <th className="py-2.5 px-2.5 font-semibold text-right whitespace-nowrap">Zużycie</th>
                <th className="py-2.5 px-2.5 font-semibold text-right whitespace-nowrap">Netto</th>
                <th className="py-2.5 px-3 font-semibold min-w-[152px] w-[166px]">Proporcja i zapas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {rows.map(({ def, summary }) => {
                const isSelected = selectedResourceId === def.id;
                const prodFmt = formatRate(summary.producedPerSec, def.unit, timeUnit, {
                  signed: false,
                  compact: true,
                });
                const consFmt = formatRate(summary.consumedPerSec, def.unit, timeUnit, {
                  signed: false,
                  compact: true,
                });
                const netFmt = formatRate(summary.netPerSec, def.unit, timeUnit, {
                  signed: true,
                  compact: false,
                });
                const throughputFmt = formatRate(summary.throughputPerSec, def.unit, timeUnit, {
                  signed: false,
                  compact: true,
                });

                const maxFlow = Math.max(summary.producedPerSec, summary.consumedPerSec, 1e-6);
                const prodPct = Math.min(100, (summary.producedPerSec / maxFlow) * 100);
                const consPct = Math.min(100, (summary.consumedPerSec / maxFlow) * 100);

                const topLink = summary.links[0];
                const isCross = summary.role === 'intermediate_cross';
                const isLocal = summary.role === 'intermediate_same';

                return (
                  <tr
                    key={def.id}
                    onClick={() => onSelectResource(def.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[rgba(56,189,248,0.11)]'
                        : 'hover:bg-[var(--surface-elevated)]'
                    }`}
                  >
                    {/* Kolumna 1: Zasób */}
                    <td className="py-2.5 px-3">
                      <div className="flex items-start gap-2">
                        <span
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-mono-num font-bold shrink-0 border border-[rgba(255,255,255,0.08)]"
                          style={{
                            background: `${def.color}22`,
                            color: def.color,
                          }}
                        >
                          {def.symbol.slice(0, 4)}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-semibold text-[var(--text)] leading-tight flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                            <span>{def.namePl}</span>
                            {nameMode === 'pl_en' && (
                              <span className="text-[11px] font-normal text-[var(--text-dim)]">
                                {def.nameEn}
                              </span>
                            )}
                          </div>
                          {(isCross || isLocal) && (
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              {isCross && (
                                <span
                                  className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-[var(--amber-soft)] text-[#fcd34d] border border-[rgba(245,158,11,0.3)]"
                                  title={
                                    topLink
                                      ? `${topLink.fromZoneName} → ${topLink.toZoneName}`
                                      : 'Półprodukt między obszarami'
                                  }
                                >
                                  <ArrowLeftRight size={10} />
                                  Półprodukt
                                </span>
                              )}
                              {!isCross && isLocal && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-[var(--cyan-soft)] text-[#7dd3fc] border border-[rgba(56,189,248,0.28)]">
                                  <RotateCcw size={10} />
                                  Obieg lokalny
                                </span>
                              )}
                              {isCross && topLink && (
                                <span className="text-[10px] text-[var(--text-dim)] truncate max-w-[210px]">
                                  {topLink.fromZoneName} → {topLink.toZoneName}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Kolumna 2: Produkcja */}
                    <td className="py-2.5 px-2.5 text-right font-mono-num text-[12px] whitespace-nowrap">
                      {summary.producedPerSec > 1e-6 ? (
                        <span className="text-[#86efac]">+{prodFmt.fullText}</span>
                      ) : (
                        <span className="text-[var(--text-dim)]">—</span>
                      )}
                    </td>

                    {/* Kolumna 3: Zużycie */}
                    <td className="py-2.5 px-2.5 text-right font-mono-num text-[12px] whitespace-nowrap">
                      {summary.consumedPerSec > 1e-6 ? (
                        <span className={summary.status === 'deficit' ? 'text-[#fca5a5]' : 'text-[var(--text-muted)]'}>
                          -{consFmt.fullText}
                        </span>
                      ) : (
                        <span className="text-[var(--text-dim)]">—</span>
                      )}
                    </td>

                    {/* Kolumna 4: Bilans netto */}
                    <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 font-mono-num text-[11.5px] font-semibold px-1.5 py-0.5 rounded-md ${
                          summary.status === 'surplus'
                            ? 'bg-[var(--green-soft)] text-[#86efac]'
                            : summary.status === 'deficit'
                              ? 'bg-[var(--red-soft)] text-[#fca5a5]'
                              : 'bg-[var(--cyan-soft)] text-[#7dd3fc]'
                        }`}
                      >
                        {summary.status === 'surplus' && <ArrowUp size={11} />}
                        {summary.status === 'deficit' && <ArrowDown size={11} />}
                        {summary.status === 'balanced' && <Minus size={11} />}
                        {netFmt.fullText}
                      </span>
                    </td>

                    {/* Kolumna 5: Proporcja i zapas */}
                    <td
                      className="py-2.5 px-3"
                      onClick={(e) => {
                        if (editingStockId === def.id) e.stopPropagation();
                      }}
                    >
                      {/* Podwójny pasek Produkcja vs Zużycie */}
                      <div className="space-y-1">
                        <div className="h-1.5 w-full rounded-full bg-[var(--bg-accent)] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-200"
                            style={{
                              width: `${prodPct}%`,
                              background: summary.status === 'deficit' ? '#22c55e' : '#34d399',
                            }}
                          />
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[var(--bg-accent)] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-200"
                            style={{
                              width: `${consPct}%`,
                              background: summary.status === 'deficit' ? '#ef4444' : '#64748b',
                            }}
                          />
                        </div>
                      </div>

                      {/* Podpis pod paskami: Zapas / Obieg / Pokrycie */}
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
                        {summary.status === 'deficit' ? (
                          editingStockId === def.id ? (
                            <form
                              className="flex items-center gap-1"
                              onSubmit={(e) => {
                                e.preventDefault();
                                commitStockEdit(def.id);
                              }}
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                autoFocus
                                type="text"
                                value={stockDraft}
                                onChange={(e) => setStockDraft(e.target.value)}
                                onBlur={() => commitStockEdit(def.id)}
                                placeholder={stockUnitLabel(def.unit)}
                                className="hud-input w-20 px-1.5 py-0.5 text-[11px] font-mono-num"
                              />
                              <span className="text-[var(--text-dim)]">{stockUnitLabel(def.unit)}</span>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                startStockEdit(def.id);
                              }}
                              className={`text-[10px] font-mono-num font-semibold px-1.5 py-0.5 rounded border cursor-pointer transition-colors ${
                                summary.cyclesRemaining !== undefined
                                  ? summary.cyclesRemaining < 10
                                    ? 'bg-[var(--red-soft)] border-[rgba(239,68,68,0.4)] text-[#fca5a5]'
                                    : summary.cyclesRemaining < 30
                                      ? 'bg-[var(--amber-soft)] border-[rgba(245,158,11,0.4)] text-[#fde68a]'
                                      : 'bg-[var(--bg-accent)] border-[var(--border)] text-[var(--text-muted)]'
                                  : 'bg-[var(--bg-accent)] border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]'
                              }`}
                              title="Kliknij, aby wpisać obecny zapas w grze"
                            >
                              {summary.cyclesRemaining !== undefined
                                ? `Zapas: ${formatCyclesRemaining(summary.cyclesRemaining)}`
                                : `+ Wpisz zapas (${stockUnitLabel(def.unit)})`}
                            </button>
                          )
                        ) : summary.throughputPerSec > 1e-6 ? (
                          <span className="text-[10px] font-mono-num text-[var(--text-muted)]">
                            ↺ Obieg: {throughputFmt.fullText} ({formatPercent(summary.selfSufficiencyPct)})
                          </span>
                        ) : (
                          <span className="text-[10px] text-[var(--text-dim)]">Czyste źródło</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

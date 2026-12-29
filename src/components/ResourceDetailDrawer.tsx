import { useMemo, useState } from 'react';
import { X, ArrowLeftRight, RotateCcw, Lightbulb, ArrowRight, Plus } from 'lucide-react';
import type {
  CatalogEntry,
  DlcId,
  NameDisplayMode,
  ResourceFlowSummary,
  TimeDisplayUnit,
  ZoneTag,
} from '../types/oni';
import { getResourceDef, ZONE_TAG_META } from '../data/resources';
import { formatNumber, formatPercent, formatRate } from '../engine/units';
import { getSuggestionsForDeficit } from '../engine/suggestions';

interface ResourceDetailDrawerProps {
  summary: ResourceFlowSummary | null;
  timeUnit: TimeDisplayUnit;
  nameMode: NameDisplayMode;
  enabledDlcs: Record<DlcId, boolean>;
  customCatalog: CatalogEntry[];
  onClose: () => void;
  onAddSuggested?: (catalogId: string) => void;
}

export function ResourceDetailDrawer({
  summary,
  timeUnit,
  nameMode,
  enabledDlcs,
  customCatalog,
  onClose,
  onAddSuggested,
}: ResourceDetailDrawerProps) {
  const [tab, setTab] = useState<'entries' | 'zones' | 'chain'>('entries');

  const suggestions = useMemo(() => {
    if (!summary || summary.status !== 'deficit') return [];
    return getSuggestionsForDeficit(summary.resourceId, summary.netPerSec, enabledDlcs, customCatalog, 3);
  }, [summary, enabledDlcs, customCatalog]);

  const byZoneGroups = useMemo(() => {
    if (!summary) return { producers: [], consumers: [] };

    const groupSide = (items: ResourceFlowSummary['producers'], total: number) => {
      const tagMap = new Map<
        ZoneTag,
        {
          tag: ZoneTag;
          total: number;
          zones: Array<{ zoneId: string; zoneName: string; color: string; amount: number; sharePct: number }>;
        }
      >();
      const zoneMap = new Map<string, { tag: ZoneTag; zoneId: string; zoneName: string; color: string; amount: number }>();

      for (const item of items) {
        const existing = zoneMap.get(item.zoneId);
        if (existing) existing.amount += item.ratePerSec;
        else {
          zoneMap.set(item.zoneId, {
            tag: item.zoneTag,
            zoneId: item.zoneId,
            zoneName: item.zoneName,
            color: item.zoneColor,
            amount: item.ratePerSec,
          });
        }
      }

      for (const z of zoneMap.values()) {
        if (!tagMap.has(z.tag)) tagMap.set(z.tag, { tag: z.tag, total: 0, zones: [] });
        const grp = tagMap.get(z.tag)!;
        grp.total += z.amount;
        grp.zones.push({
          zoneId: z.zoneId,
          zoneName: z.zoneName,
          color: z.color,
          amount: z.amount,
          sharePct: total > 1e-6 ? (z.amount / total) * 100 : 0,
        });
      }

      return Array.from(tagMap.values())
        .map((g) => ({
          ...g,
          sharePct: total > 1e-6 ? (g.total / total) * 100 : 0,
          zones: g.zones.sort((a, b) => b.amount - a.amount),
        }))
        .sort((a, b) => b.total - a.total);
    };

    return {
      producers: groupSide(summary.producers, summary.producedPerSec),
      consumers: groupSide(summary.consumers, summary.consumedPerSec),
    };
  }, [summary]);

  if (!summary) {
    return (
      <aside className="hidden xl:flex hud-panel p-5 flex-col items-center justify-center text-center min-h-[260px]">
        <div className="text-sm font-medium text-[var(--text-muted)]">
          Wybierz dowolny zasób z tabeli
        </div>
        <p className="text-xs text-[var(--text-dim)] mt-1 max-w-[230px]">
          Zobaczysz dokładny podział na producentów, konsumentów, obszary oraz łańcuch półproduktów.
        </p>
      </aside>
    );
  }

  const def = getResourceDef(summary.resourceId);
  const netFmt = formatRate(summary.netPerSec, def.unit, timeUnit, { signed: true });
  const prodFmt = formatRate(summary.producedPerSec, def.unit, timeUnit, { signed: false });
  const consFmt = formatRate(summary.consumedPerSec, def.unit, timeUnit, { signed: false });

  return (
    <aside
      className="hud-panel p-4 flex flex-col gap-3.5 h-fit xl:sticky xl:top-[72px]"
      aria-label={`Szczegóły zasobu ${def.namePl}`}
    >
      {/* Nagłówek */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-mono-num font-bold shrink-0"
            style={{ background: `${def.color}22`, color: def.color }}
          >
            {def.symbol.slice(0, 4)}
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[var(--text)] truncate">
              {def.namePl}
              {nameMode === 'pl_en' && (
                <span className="ml-1.5 text-xs font-normal text-[var(--text-dim)]">
                  {def.nameEn}
                </span>
              )}
            </h3>
            <div className="text-xs mt-0.5 flex items-center gap-1.5">
              <span
                className={
                  summary.status === 'surplus'
                    ? 'text-[#86efac]'
                    : summary.status === 'deficit'
                      ? 'text-[#fca5a5]'
                      : 'text-[#7dd3fc]'
                }
              >
                {summary.status === 'surplus'
                  ? 'Nadwyżka'
                  : summary.status === 'deficit'
                    ? 'Deficyt'
                    : 'Zbilansowane'}
              </span>
              <span className="text-[var(--text-dim)]">·</span>
              <span className="font-mono-num font-semibold text-[var(--text)]">{netFmt.fullText}</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="hud-btn !p-1.5"
          aria-label="Zamknij szczegóły"
        >
          <X size={14} />
        </button>
      </div>

      {/* Zakładki */}
      <div className="grid grid-cols-3 rounded-lg border border-[var(--border)] bg-[var(--bg-accent)] p-0.5 text-[11px]">
        <button
          type="button"
          onClick={() => setTab('entries')}
          className={`py-1.5 rounded-md font-medium cursor-pointer transition-colors ${
            tab === 'entries'
              ? 'bg-[var(--surface-hover)] text-[var(--text)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          Wg wpisów
        </button>
        <button
          type="button"
          onClick={() => setTab('zones')}
          className={`py-1.5 rounded-md font-medium cursor-pointer transition-colors ${
            tab === 'zones'
              ? 'bg-[var(--surface-hover)] text-[var(--text)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          Wg obszarów
        </button>
        <button
          type="button"
          id="drawer-tab-chain"
          onClick={() => setTab('chain')}
          className={`py-1.5 rounded-md font-medium cursor-pointer transition-colors ${
            tab === 'chain'
              ? 'bg-[var(--surface-hover)] text-[var(--text)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          Łańcuch
        </button>
      </div>

      {/* Treść: Wg wpisów */}
      {tab === 'entries' && (
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[var(--text-dim)] font-semibold mb-2">
              <span>Producenci</span>
              <span className="font-mono-num text-[#86efac]">+{prodFmt.fullText}</span>
            </div>
            {summary.producers.length === 0 ? (
              <div className="text-xs text-[var(--text-dim)] italic">Brak źródeł produkcji</div>
            ) : (
              <div className="space-y-2.5">
                {summary.producers.map((p, idx) => (
                  <div key={`${p.entryId}-p-${idx}`}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-[var(--text)] font-medium">
                        {p.namePl}{' '}
                        <span className="text-[var(--text-dim)] font-mono-num">×{formatNumber(p.count)}</span>
                      </span>
                      <span className="font-mono-num text-[#86efac] shrink-0">
                        +{formatRate(p.ratePerSec, def.unit, timeUnit, { compact: true }).fullText}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-1.5 flex-1 rounded-full bg-[var(--bg-accent)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--green)]"
                          style={{ width: `${Math.min(100, p.sharePct)}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono-num text-[var(--text-dim)] w-8 text-right">
                        {formatPercent(p.sharePct)}
                      </span>
                    </div>
                    <div className="text-[10px] text-[var(--text-dim)] mt-0.5 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: p.zoneColor }} />
                      <span className="truncate">{p.zoneName}</span>
                      {p.uptimePct < 99.9 && <span className="font-mono-num">· {Math.round(p.uptimePct)}%</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-[var(--border)] pt-3">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[var(--text-dim)] font-semibold mb-2">
              <span>Konsumenci</span>
              <span className="font-mono-num text-[#fca5a5]">-{consFmt.fullText}</span>
            </div>
            {summary.consumers.length === 0 ? (
              <div className="text-xs text-[var(--text-dim)] italic">Brak odbiorców</div>
            ) : (
              <div className="space-y-2.5">
                {summary.consumers.map((c, idx) => (
                  <div key={`${c.entryId}-c-${idx}`}>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-[var(--text)] font-medium">
                        {c.namePl}{' '}
                        <span className="text-[var(--text-dim)] font-mono-num">×{formatNumber(c.count)}</span>
                      </span>
                      <span className="font-mono-num text-[#fca5a5] shrink-0">
                        -{formatRate(c.ratePerSec, def.unit, timeUnit, { compact: true }).fullText}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-1.5 flex-1 rounded-full bg-[var(--bg-accent)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--red)]"
                          style={{ width: `${Math.min(100, c.sharePct)}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-mono-num text-[var(--text-dim)] w-8 text-right">
                        {formatPercent(c.sharePct)}
                      </span>
                    </div>
                    <div className="text-[10px] text-[var(--text-dim)] mt-0.5 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: c.zoneColor }} />
                      <span className="truncate">{c.zoneName}</span>
                      {c.uptimePct < 99.9 && <span className="font-mono-num">· {Math.round(c.uptimePct)}%</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Treść: Wg obszarów (z grupowaniem np. Farmy razem!) */}
      {tab === 'zones' && (
        <div className="space-y-4">
          {(['producers', 'consumers'] as const).map((side) => {
            const list = byZoneGroups[side];
            const isProd = side === 'producers';
            return (
              <div key={side} className={!isProd ? 'border-t border-[var(--border)] pt-3' : ''}>
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-dim)] font-semibold mb-2">
                  {isProd ? 'Produkcja wg obszarów' : 'Zużycie wg obszarów'}
                </div>
                {list.length === 0 ? (
                  <div className="text-xs text-[var(--text-dim)] italic">Brak</div>
                ) : (
                  <div className="space-y-3">
                    {list.map((grp) => (
                      <div key={grp.tag} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="flex items-center gap-1.5 text-[var(--text)]">
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ background: ZONE_TAG_META[grp.tag].color }}
                            />
                            {ZONE_TAG_META[grp.tag].labelPl}
                            {grp.zones.length > 1 && (
                              <span className="text-[10px] font-normal text-[var(--text-dim)]">
                                ({grp.zones.length} razem)
                              </span>
                            )}
                          </span>
                          <span className={`font-mono-num ${isProd ? 'text-[#86efac]' : 'text-[#fca5a5]'}`}>
                            {isProd ? '+' : '-'}
                            {formatRate(grp.total, def.unit, timeUnit, { compact: true }).fullText}{' '}
                            <span className="text-[10px] text-[var(--text-dim)]">
                              ({formatPercent(grp.sharePct)})
                            </span>
                          </span>
                        </div>
                        {grp.zones.map((z) => (
                          <div
                            key={z.zoneId}
                            className="pl-3.5 flex items-center justify-between text-[11px] text-[var(--text-muted)]"
                          >
                            <span className="truncate flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full" style={{ background: z.color }} />
                              {z.zoneName}
                            </span>
                            <span className="font-mono-num shrink-0 ml-2">
                              {isProd ? '+' : '-'}
                              {formatRate(z.amount, def.unit, timeUnit, { compact: true }).fullText}
                            </span>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Treść: Łańcuch półproduktów */}
      {tab === 'chain' && (
        <div className="space-y-3 text-xs">
          <div className="p-2.5 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)]">
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-muted)]">Rola w kolonii:</span>
              <span className="font-semibold text-[var(--text)]">
                {summary.role === 'intermediate_cross' && '⇄ Półprodukt między obszarami'}
                {summary.role === 'intermediate_same' && '↺ Obieg lokalny'}
                {summary.role === 'source' && 'Czyste źródło'}
                {summary.role === 'sink' && 'Czyste zużycie (złoża)'}
              </span>
            </div>
            <div className="flex items-center justify-between mt-1.5">
              <span className="text-[var(--text-muted)]">Pokrycie popytu:</span>
              <span className="font-mono-num font-semibold text-[var(--text)]">
                {formatPercent(summary.selfSufficiencyPct)}
              </span>
            </div>
          </div>

          {summary.localLoopPerSec > 1e-6 && (
            <div className="p-2.5 rounded-lg bg-[var(--cyan-soft)] border border-[rgba(56,189,248,0.28)]">
              <div className="flex items-center gap-1.5 font-semibold text-[#bae6fd]">
                <RotateCcw size={13} />
                Obieg lokalny (w tej samej strefie)
              </div>
              <div className="mt-1 font-mono-num text-[var(--text)]">
                {formatRate(summary.localLoopPerSec, def.unit, timeUnit).fullText}
              </div>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                Produkowane i od razu zużywane w tym samym obszarze (nie wymaga transportu).
              </p>
            </div>
          )}

          {summary.links.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-dim)] font-semibold flex items-center gap-1.5">
                <ArrowLeftRight size={12} className="text-[var(--amber)]" />
                Transfery między obszarami
              </div>
              {summary.links.map((l, idx) => (
                <div
                  key={`${l.fromZoneId}-${l.toZoneId}-${idx}`}
                  className="p-2 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)] flex flex-col gap-1"
                >
                  <div className="flex items-center gap-1.5 text-[11px] flex-wrap">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: l.fromZoneColor }} />
                    <span className="font-medium text-[var(--text)]">{l.fromZoneName}</span>
                    <ArrowRight size={11} className="text-[var(--amber)] shrink-0" />
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: l.toZoneColor }} />
                    <span className="font-medium text-[var(--text)]">{l.toZoneName}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-num">
                    <span className="text-[#fcd34d]">
                      {formatRate(l.ratePerSec, def.unit, timeUnit).fullText}
                    </span>
                    <span className="text-[var(--text-dim)]">
                      {formatPercent(l.shareOfConsumerPct)} popytu celu
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {summary.links.length === 0 && summary.localLoopPerSec <= 1e-6 && (
            <div className="text-[11px] text-[var(--text-dim)] italic">
              Ten zasób nie jest obecnie półproduktem — występuje wyłącznie jako zewnętrzne źródło lub zużycie ze złoża.
            </div>
          )}
        </div>
      )}

      {/* Sugestie zamykania deficytu */}
      {suggestions.length > 0 && (
        <div className="p-3 rounded-lg bg-[var(--amber-soft)] border border-[rgba(245,158,11,0.3)] space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#fde68a]">
            <Lightbulb size={13} />
            Sugestia: jak zamknąć deficyt
          </div>
          <div className="space-y-1.5">
            {suggestions.map((s) => (
              <div
                key={s.catalogId}
                className="flex items-center justify-between gap-2 text-[11px] text-[var(--text)]"
              >
                <span className="truncate">
                  <strong className="font-mono-num text-[#fde68a]">
                    +{s.unitsNeeded < 1 ? s.unitsNeeded.toFixed(2) : Math.ceil(s.unitsNeeded)}×
                  </strong>{' '}
                  {s.namePl}
                </span>
                {onAddSuggested && (
                  <button
                    type="button"
                    onClick={() => onAddSuggested(s.catalogId)}
                    className="hud-btn !py-1 !px-1.5 !text-[10px] shrink-0"
                    title="Dodaj 1 szt. do kolonii"
                  >
                    <Plus size={11} />
                    Dodaj
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}

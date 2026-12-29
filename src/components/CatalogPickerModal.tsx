import { useMemo, useState } from 'react';
import { X, Search, Plus } from 'lucide-react';
import type { CatalogEntry, DlcId, NameDisplayMode, Zone } from '../types/oni';
import { getAllCatalogEntries } from '../data/catalog';
import { DLC_META, getResourceDef } from '../data/resources';

interface CatalogPickerModalProps {
  allowedKinds: CatalogEntry['kind'][];
  enabledDlcs: Record<DlcId, boolean>;
  nameMode: NameDisplayMode;
  customCatalog: CatalogEntry[];
  zones: Zone[];
  defaultZoneId: string;
  onAdd: (item: CatalogEntry, zoneId: string) => void;
  onClose: () => void;
}

export function CatalogPickerModal({
  allowedKinds,
  enabledDlcs,
  nameMode,
  customCatalog,
  zones,
  defaultZoneId,
  onAdd,
  onClose,
}: CatalogPickerModalProps) {
  const [query, setQuery] = useState('');
  const [dlcFilter, setDlcFilter] = useState<DlcId | 'all'>('all');
  const [targetZoneId, setTargetZoneId] = useState(defaultZoneId || zones[0]?.id || '');

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return getAllCatalogEntries(customCatalog).filter((item) => {
      if (!allowedKinds.includes(item.kind)) return false;
      if (!enabledDlcs[item.dlc] && item.kind !== 'custom') return false;
      if (dlcFilter !== 'all' && item.dlc !== dlcFilter) return false;
      if (q) {
        const hay = `${item.namePl} ${item.nameEn} ${item.category} ${item.descriptionPl ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allowedKinds, enabledDlcs, dlcFilter, query, customCatalog]);

  const activeDlcs = (Object.keys(DLC_META) as DlcId[]).filter((d) => enabledDlcs[d]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
      <div className="hud-panel w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="p-4 border-b border-[var(--border)] flex items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[var(--text)]">Dodaj z katalogu ONI</h2>
          <button type="button" onClick={onClose} className="hud-btn !p-1.5">
            <X size={15} />
          </button>
        </div>

        <div className="p-4 border-b border-[var(--border)] space-y-2.5 bg-[var(--bg-accent)]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-dim)]" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Szukaj np. Elektrolizer, Alveo, Hatch..."
                className="hud-input w-full pl-8 pr-3 py-2 text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[var(--text-dim)] shrink-0">Do obszaru:</span>
              {zones.length === 0 ? (
                <span className="text-[11px] text-[#7dd3fc] italic">
                  utworzy się automatycznie nowy obszar
                </span>
              ) : (
                <select
                  value={targetZoneId}
                  onChange={(e) => setTargetZoneId(e.target.value)}
                  className="hud-select flex-1 px-2.5 py-2 text-xs"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setDlcFilter('all')}
              className={`hud-pill !py-1 ${dlcFilter === 'all' ? 'hud-pill-active' : ''}`}
            >
              Wszystkie DLC
            </button>
            {activeDlcs.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDlcFilter(d)}
                className={`hud-pill !py-1 ${dlcFilter === d ? 'hud-pill-active' : ''}`}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: DLC_META[d].color }} />
                {DLC_META[d].shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {items.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">
              Nic nie znaleziono. Sprawdź filtry DLC lub wyszukiwaną frazę.
            </div>
          ) : (
            items.map((item) => {
              const dlc = DLC_META[item.dlc];
              const inTags = item.inputs.map((i) => getResourceDef(i.resourceId).symbol).join(', ');
              const outTags = item.outputs.map((o) => getResourceDef(o.resourceId).symbol).join(', ');
              return (
                <div
                  key={item.id}
                  className="p-3 rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--text)]">{item.namePl}</span>
                      {nameMode === 'pl_en' && (
                        <span className="text-[11px] text-[var(--text-dim)]">{item.nameEn}</span>
                      )}
                      {item.dlc !== 'base' && (
                        <span
                          className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
                          style={{ color: dlc.color, background: `${dlc.color}18` }}
                        >
                          {dlc.shortLabel}
                        </span>
                      )}
                    </div>
                    {item.descriptionPl && (
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{item.descriptionPl}</p>
                    )}
                    <div className="mt-1 flex flex-wrap gap-2 text-[10px] font-mono-num text-[var(--text-dim)]">
                      {inTags && <span>Wejście: {inTags}</span>}
                      {outTags && <span>Wyjście: {outTags}</span>}
                      {item.recipes && item.recipes.length > 0 && (
                        <span className="text-[#7dd3fc]">{item.recipes.length} receptur</span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="hud-btn hud-btn-primary shrink-0"
                    onClick={() => {
                      onAdd(item, targetZoneId);
                      onClose();
                    }}
                  >
                    <Plus size={14} />
                    Dodaj
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

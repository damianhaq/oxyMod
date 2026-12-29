import { useMemo, useState } from 'react';
import { X, ArrowRight, Trash2 } from 'lucide-react';
import type { CalculationResult, TimeDisplayUnit, Zone, ZoneConnection } from '../types/oni';
import { getResourceDef, RESOURCES } from '../data/resources';
import { CYCLE_SECONDS } from '../engine/units';

interface ConnectionModalProps {
  zones: Zone[];
  astResult: CalculationResult;
  timeUnit: TimeDisplayUnit;
  initial?: ZoneConnection;
  presetFromId?: string;
  presetToId?: string;
  onSave: (data: {
    fromZoneId: string;
    toZoneId: string;
    resourceId: string;
    manualRatePerSec?: number;
    notes?: string;
  }) => void;
  onDelete?: () => void;
  onClose: () => void;
}

export function ConnectionModal({
  zones,
  astResult,
  timeUnit,
  initial,
  presetFromId,
  presetToId,
  onSave,
  onDelete,
  onClose,
}: ConnectionModalProps) {
  const defaultFrom = initial?.fromZoneId ?? presetFromId ?? zones[0]?.id ?? '';
  const defaultTo =
    initial?.toZoneId ??
    presetToId ??
    zones.find((z) => z.id !== defaultFrom)?.id ??
    defaultFrom;

  const [fromZoneId, setFromZoneId] = useState(defaultFrom);
  const [toZoneId, setToZoneId] = useState(defaultTo);

  const suggestedResourceIds = useMemo(() => {
    const fromOut = Object.keys(astResult.zoneSummaries[fromZoneId]?.producedByResource ?? {}).filter(
      (r) => (astResult.zoneSummaries[fromZoneId]?.producedByResource[r] ?? 0) > 1e-6 && r !== 'heat'
    );
    const toIn = Object.keys(astResult.zoneSummaries[toZoneId]?.consumedByResource ?? {}).filter(
      (r) => (astResult.zoneSummaries[toZoneId]?.consumedByResource[r] ?? 0) > 1e-6 && r !== 'heat'
    );
    const matched = fromOut.filter((r) => toIn.includes(r));
    return Array.from(new Set([...matched, ...fromOut, ...toIn]));
  }, [astResult, fromZoneId, toZoneId]);

  const [resourceId, setResourceId] = useState(
    initial?.resourceId ?? suggestedResourceIds[0] ?? 'water'
  );

  const [rateMode, setRateMode] = useState<'auto' | 'manual'>(
    initial?.manualRatePerSec !== undefined ? 'manual' : 'auto'
  );

  const resDef = getResourceDef(resourceId);
  const displayUnitLabel = (() => {
    if (resDef.unit === 'mass') return timeUnit === 'cycle' ? 'kg/cykl' : 'g/s';
    if (resDef.unit === 'kcal') return timeUnit === 'cycle' ? 'kcal/cykl' : 'kcal/s';
    if (resDef.unit === 'power') return 'W';
    if (resDef.unit === 'heat') return 'kDTU/s';
    return timeUnit === 'cycle' ? 'szt./cykl' : 'szt./s';
  })();

  const toDisplayRate = (basePerSec: number) => {
    if (resDef.unit === 'mass') return timeUnit === 'cycle' ? (basePerSec * CYCLE_SECONDS) / 1000 : basePerSec;
    if (resDef.unit === 'kcal') return timeUnit === 'cycle' ? basePerSec * CYCLE_SECONDS : basePerSec;
    if (resDef.unit === 'power') return basePerSec;
    if (resDef.unit === 'heat') return basePerSec / 1000;
    return timeUnit === 'cycle' ? basePerSec * CYCLE_SECONDS : basePerSec;
  };

  const fromDisplayRate = (val: number) => {
    if (resDef.unit === 'mass') return timeUnit === 'cycle' ? (val * 1000) / CYCLE_SECONDS : val;
    if (resDef.unit === 'kcal') return timeUnit === 'cycle' ? val / CYCLE_SECONDS : val;
    if (resDef.unit === 'power') return val;
    if (resDef.unit === 'heat') return val * 1000;
    return timeUnit === 'cycle' ? val / CYCLE_SECONDS : val;
  };

  const [manualValue, setManualValue] = useState(() =>
    initial?.manualRatePerSec !== undefined
      ? String(Number(toDisplayRate(initial.manualRatePerSec).toFixed(2)))
      : ''
  );
  const [notes, setNotes] = useState(initial?.notes ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromZoneId || !toZoneId || fromZoneId === toZoneId) return;
    const parsed = Number(manualValue.replace(',', '.'));
    const manualRatePerSec =
      rateMode === 'manual' && !Number.isNaN(parsed) && parsed > 0
        ? fromDisplayRate(parsed)
        : undefined;
    onSave({
      fromZoneId,
      toZoneId,
      resourceId,
      manualRatePerSec,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
      <div className="hud-panel w-full max-w-md p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-[var(--text)]">
            {initial ? 'Edytuj połączenie' : 'Połącz obszary linią'}
          </h2>
          <button type="button" onClick={onClose} className="hud-btn !p-1.5" aria-label="Zamknij">
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Z -> Do */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
            <div>
              <label className="block text-[11px] text-[var(--text-muted)] mb-1">Skąd (wyjście)</label>
              <select
                value={fromZoneId}
                onChange={(e) => setFromZoneId(e.target.value)}
                className="hud-select w-full px-2.5 py-2 text-xs"
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="pb-2 text-[var(--cyan)]">
              <ArrowRight size={15} />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--text-muted)] mb-1">Dokąd (wejście)</label>
              <select
                value={toZoneId}
                onChange={(e) => setToZoneId(e.target.value)}
                className="hud-select w-full px-2.5 py-2 text-xs"
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.id} disabled={z.id === fromZoneId}>
                    {z.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {fromZoneId === toZoneId && (
            <div className="text-[11px] text-[#fca5a5]">
              Wybierz dwa różne obszary, aby utworzyć połączenie.
            </div>
          )}

          {/* Sugerowane zasoby */}
          {suggestedResourceIds.length > 0 && (
            <div>
              <div className="text-[11px] text-[var(--text-muted)] mb-1.5">
                Pasujące z tych obszarów:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {suggestedResourceIds.slice(0, 6).map((rId) => {
                  const def = getResourceDef(rId);
                  return (
                    <button
                      key={rId}
                      type="button"
                      onClick={() => setResourceId(rId)}
                      className={`hud-pill !py-1 !px-2 ${resourceId === rId ? 'hud-pill-active' : ''}`}
                    >
                      <span className="w-2 h-2 rounded-full" style={{ background: def.color }} />
                      {def.namePl}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Wybór dowolnego zasobu */}
          <div>
            <label className="block text-[11px] text-[var(--text-muted)] mb-1">Przesyłany zasób</label>
            <select
              id="select-connection-resource"
              value={resourceId}
              onChange={(e) => setResourceId(e.target.value)}
              className="hud-select w-full px-2.5 py-2 text-xs"
            >
              {RESOURCES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.namePl} ({r.symbol})
                </option>
              ))}
            </select>
          </div>

          {/* Tryb ilości */}
          <div className="space-y-2">
            <label className="block text-[11px] text-[var(--text-muted)]">Ilość przepływu</label>
            <div className="grid grid-cols-2 rounded-lg border border-[var(--border)] bg-[var(--bg-accent)] p-0.5">
              <button
                type="button"
                onClick={() => setRateMode('auto')}
                className={`py-1.5 rounded-md text-[11px] font-medium cursor-pointer ${
                  rateMode === 'auto'
                    ? 'bg-[var(--surface-hover)] text-[var(--text)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Automatycznie z bilansu
              </button>
              <button
                type="button"
                onClick={() => setRateMode('manual')}
                className={`py-1.5 rounded-md text-[11px] font-medium cursor-pointer ${
                  rateMode === 'manual'
                    ? 'bg-[var(--surface-hover)] text-[var(--text)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Wpisz ręcznie
              </button>
            </div>
            {rateMode === 'manual' && (
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={manualValue}
                  onChange={(e) => setManualValue(e.target.value)}
                  placeholder="np. 240"
                  className="hud-input flex-1 px-3 py-1.5 text-xs font-mono-num"
                />
                <span className="text-[var(--text-muted)] font-mono-num">{displayUnitLabel}</span>
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] text-[var(--text-muted)] mb-1">Notatka (opcjonalnie)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="np. izolowana rura ceramiczna"
              className="hud-input w-full px-3 py-1.5 text-xs"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
            {initial && onDelete ? (
              <button
                type="button"
                id="btn-delete-connection"
                onClick={() => {
                  onDelete();
                  onClose();
                }}
                className="hud-btn hud-btn-danger"
              >
                <Trash2 size={13} />
                Usuń linię
              </button>
            ) : (
              <div />
            )}
            <div className="flex gap-2">
              <button type="button" className="hud-btn" onClick={onClose}>
                Anuluj
              </button>
              <button
                type="submit"
                id="btn-save-connection"
                disabled={fromZoneId === toZoneId}
                className="hud-btn hud-btn-primary"
              >
                {initial ? 'Zapisz' : 'Utwórz połączenie'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

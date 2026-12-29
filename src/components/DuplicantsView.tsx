import { Plus, Minus, Trash2, Users, Cpu } from 'lucide-react';
import type { ColonyEntry, ColonyState, DuplicantConfig } from '../types/oni';
import {
  DUPLICANT_DEFAULT_BIONIC,
  DUPLICANT_DEFAULT_STANDARD,
  getDuplicantFlowsPerUnit,
} from '../data/duplicants';
import { getResourceDef } from '../data/resources';
import { formatRate } from '../engine/units';

interface DuplicantsViewProps {
  state: ColonyState;
  onAddGroup: (kind: 'standard' | 'bionic', zoneId: string) => void;
  onUpdateEntry: (entryId: string, patch: Partial<ColonyEntry>) => void;
  onDeleteEntry: (entryId: string) => void;
}

export function DuplicantsView({
  state,
  onAddGroup,
  onUpdateEntry,
  onDeleteEntry,
}: DuplicantsViewProps) {
  const asteroidId =
    state.scope.type === 'colony' ? state.asteroids[0]?.id ?? '' : state.scope.asteroidId;
  const zones = state.zones.filter((z) => z.asteroidId === asteroidId);
  const groups = state.entries.filter(
    (e) =>
      e.kind === 'duplicant_group' &&
      (state.scope.type === 'colony' || e.asteroidId === asteroidId)
  );
  const defaultZoneId =
    state.scope.type === 'zones' && state.scope.zoneIds[0]
      ? state.scope.zoneIds[0]
      : zones.find((z) => z.tag === 'living')?.id ?? zones[0]?.id ?? '';

  const updateCfg = (entry: ColonyEntry, patch: Partial<DuplicantConfig>) => {
    const base =
      entry.duplicantConfig ??
      (entry.catalogId === 'duplicant_bionic'
        ? DUPLICANT_DEFAULT_BIONIC
        : DUPLICANT_DEFAULT_STANDARD);
    onUpdateEntry(entry.id, { duplicantConfig: { ...base, ...patch } });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-[var(--text)]">Duplikanci</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Zarządzaj załogą standardową oraz bioniczną (Bionic Booster Pack) z uwzględnieniem cech i obiegu łazienkowego.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            id="btn-add-standard-dupes"
            className="hud-btn hud-btn-primary"
            onClick={() => onAddGroup('standard', defaultZoneId)}
          >
            <Users size={14} />
            + Grupa standardowych
          </button>
          {state.settings.enabledDlcs.bionic && (
            <button
              type="button"
              id="btn-add-bionic-dupes"
              className="hud-btn !border-[rgba(245,158,11,0.45)] !bg-[var(--amber-soft)] !text-[#fde68a]"
              onClick={() => onAddGroup('bionic', defaultZoneId)}
            >
              <Cpu size={14} />
              + Grupa bionicznych
            </button>
          )}
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="hud-panel p-10 text-center text-xs text-[var(--text-muted)]">
          Brak Duplikantów na wybranej asteroidzie. Dodaj grupę powyżej.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
          {groups.map((entry) => {
            const cfg =
              entry.duplicantConfig ??
              (entry.catalogId === 'duplicant_bionic'
                ? DUPLICANT_DEFAULT_BIONIC
                : DUPLICANT_DEFAULT_STANDARD);
            const isBionic = cfg.kind === 'bionic';
            const perUnit = getDuplicantFlowsPerUnit(cfg, state.settings.difficulty);
            const astZones = state.zones.filter((z) => z.asteroidId === entry.asteroidId);

            return (
              <article key={entry.id} className="hud-card p-4 space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                        isBionic
                          ? 'bg-[var(--amber-soft)] border-[rgba(245,158,11,0.35)] text-[#fcd34d]'
                          : 'bg-[var(--cyan-soft)] border-[rgba(56,189,248,0.35)] text-[#7dd3fc]'
                      }`}
                    >
                      {isBionic ? <Cpu size={17} /> : <Users size={17} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        value={entry.label ?? (isBionic ? 'Bioniczni Duplikanci' : 'Duplikanci')}
                        onChange={(e) => onUpdateEntry(entry.id, { label: e.target.value })}
                        className="bg-transparent text-sm font-bold text-[var(--text)] outline-none border-b border-transparent focus:border-[var(--cyan)] w-full"
                      />
                      <div className="text-[11px] text-[var(--text-dim)] mt-0.5">
                        {isBionic ? 'The Bionic Booster Pack · 0 kcal' : 'Standardowy Duplikant'}
                      </div>
                    </div>
                  </div>

                  {/* Licznik - / + */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      className="hud-btn !p-1.5"
                      onClick={() => onUpdateEntry(entry.id, { count: Math.max(0, entry.count - 1) })}
                      aria-label="Zmniejsz liczbę"
                    >
                      <Minus size={13} />
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={entry.count}
                      onChange={(e) =>
                        onUpdateEntry(entry.id, { count: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="hud-input w-14 text-center py-1 text-sm font-mono-num font-bold"
                    />
                    <button
                      type="button"
                      className="hud-btn !p-1.5"
                      onClick={() => onUpdateEntry(entry.id, { count: entry.count + 1 })}
                      aria-label="Zwiększ liczbę"
                    >
                      <Plus size={13} />
                    </button>
                    <button
                      type="button"
                      className="hud-btn !p-1.5 hover:!text-[#fca5a5]"
                      onClick={() => onDeleteEntry(entry.id)}
                      title="Usuń grupę"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {/* Wybór obszaru i opcji */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] text-[var(--text-dim)] mb-1">Obszar</label>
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

                  {isBionic ? (
                    <div>
                      <label className="block text-[11px] text-[var(--text-dim)] mb-1">
                        Typ Power Banku
                      </label>
                      <select
                        value={cfg.bionicPowerBank}
                        onChange={(e) =>
                          updateCfg(entry, {
                            bionicPowerBank: e.target.value as 'eco' | 'metal',
                          })
                        }
                        className="hud-select w-full px-2.5 py-1.5 text-xs"
                      >
                        <option value="eco">Eco Power Bank (ładowalny)</option>
                        <option value="metal">Metal Power Bank (jednorazowy)</option>
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] text-[var(--text-dim)] mb-1">
                        Obieg łazienkowy
                      </label>
                      <select
                        value={cfg.toiletMode}
                        onChange={(e) =>
                          updateCfg(entry, {
                            toiletMode: e.target.value as DuplicantConfig['toiletMode'],
                          })
                        }
                        className="hud-select w-full px-2.5 py-1.5 text-xs"
                      >
                        <option value="lavatory">Toaleta (H₂O → pH₂O)</option>
                        <option value="outhouse">Sławojka (Ziemia → Brudna ziemia)</option>
                        <option value="none">Nie uwzględniaj</option>
                      </select>
                    </div>
                  )}
                </div>

                {/* Cechy */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      updateCfg(entry, {
                        traits: { ...cfg.traits, mouthBreather: !cfg.traits.mouthBreather },
                      })
                    }
                    className={`hud-pill !py-1 !text-[11px] ${cfg.traits.mouthBreather ? 'hud-pill-active' : ''}`}
                  >
                    Mouth Breather (+100 g/s O₂)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateCfg(entry, {
                        traits: { ...cfg.traits, diversLungs: !cfg.traits.diversLungs },
                      })
                    }
                    className={`hud-pill !py-1 !text-[11px] ${cfg.traits.diversLungs ? 'hud-pill-active' : ''}`}
                  >
                    Diver's Lungs (-25 g/s O₂)
                  </button>
                  {!isBionic && (
                    <button
                      type="button"
                      onClick={() =>
                        updateCfg(entry, {
                          traits: { ...cfg.traits, bottomlessStomach: !cfg.traits.bottomlessStomach },
                        })
                      }
                      className={`hud-pill !py-1 !text-[11px] ${cfg.traits.bottomlessStomach ? 'hud-pill-active' : ''}`}
                    >
                      Bottomless (+500 kcal)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      updateCfg(entry, {
                        traits: { ...cfg.traits, flatulent: !cfg.traits.flatulent },
                      })
                    }
                    className={`hud-pill !py-1 !text-[11px] ${cfg.traits.flatulent ? 'hud-pill-active' : ''}`}
                  >
                    Flatulent (+CH₄)
                  </button>
                </div>

                {/* Podgląd łącznego wpływu grupy */}
                <div className="pt-2 border-t border-[var(--border)] flex flex-wrap gap-1.5">
                  {perUnit.inputs.map((inp) => {
                    const def = getResourceDef(inp.resourceId);
                    return (
                      <span
                        key={inp.resourceId}
                        className="text-[11px] font-mono-num px-2 py-0.5 rounded bg-[var(--red-soft)] text-[#fecaca]"
                      >
                        {def.symbol} -{formatRate(inp.ratePerSec * entry.count, def.unit, state.settings.timeUnit, { compact: true }).fullText}
                      </span>
                    );
                  })}
                  {perUnit.outputs.map((out) => {
                    const def = getResourceDef(out.resourceId);
                    return (
                      <span
                        key={out.resourceId}
                        className="text-[11px] font-mono-num px-2 py-0.5 rounded bg-[var(--green-soft)] text-[#bbf7d0]"
                      >
                        {def.symbol} +{formatRate(out.ratePerSec * entry.count, def.unit, state.settings.timeUnit, { compact: true }).fullText}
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

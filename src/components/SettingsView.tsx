import { useState } from 'react';
import { Plus, Trash2, RotateCcw } from 'lucide-react';
import type { ColonySettings, ColonyState, DlcId } from '../types/oni';
import { DLC_META } from '../data/resources';
import { DIFFICULTY_PRESETS } from '../data/duplicants';

interface SettingsViewProps {
  state: ColonyState;
  onUpdateSettings: (patch: Partial<ColonySettings>) => void;
  onAddAsteroid: (name: string) => void;
  onDeleteAsteroid: (asteroidId: string) => void;
  onDeleteCustomCatalog: (catalogId: string) => void;
  onResetToEmpty: () => void;
  onResetToDemo: () => void;
}

export function SettingsView({
  state,
  onUpdateSettings,
  onAddAsteroid,
  onDeleteAsteroid,
  onDeleteCustomCatalog,
  onResetToEmpty,
  onResetToDemo,
}: SettingsViewProps) {
  const [newAstName, setNewAstName] = useState('');

  const handleToggleDlc = (dlc: DlcId) => {
    if (dlc === 'base') return;
    onUpdateSettings({
      enabledDlcs: {
        ...state.settings.enabledDlcs,
        [dlc]: !state.settings.enabledDlcs[dlc],
      },
    });
  };

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h1 className="text-lg font-bold tracking-tight text-[var(--text)]">Ustawienia i dane</h1>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          Zarządzaj aktywnymi DLC, poziomem trudności, asteroidami (Spaced Out!) i własnymi wpisami.
        </p>
      </div>

      {/* DLC */}
      <section className="hud-panel p-4 space-y-3">
        <h2 className="text-sm font-bold text-[var(--text)]">Aktywne dodatki (DLC)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {(Object.keys(DLC_META) as DlcId[]).map((dlc) => {
            const meta = DLC_META[dlc];
            const enabled = state.settings.enabledDlcs[dlc];
            return (
              <label
                key={dlc}
                className={`p-3 rounded-lg border flex items-center gap-2.5 cursor-pointer transition-colors ${
                  enabled
                    ? 'bg-[var(--surface-elevated)] border-[var(--border-strong)]'
                    : 'bg-[var(--bg-accent)] border-[var(--border)] opacity-60'
                }`}
              >
                <input
                  type="checkbox"
                  checked={enabled}
                  disabled={dlc === 'base'}
                  onChange={() => handleToggleDlc(dlc)}
                  className="accent-[#38bdf8] w-4 h-4"
                />
                <span className="w-2 h-2 rounded-full shrink-0" style={{ background: meta.color }} />
                <span className="font-medium text-[var(--text)]">{meta.labelPl}</span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Poziom trudności */}
      <section className="hud-panel p-4 space-y-3">
        <h2 className="text-sm font-bold text-[var(--text)]">Mnożniki zużycia Duplikantów</h2>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(DIFFICULTY_PRESETS) as Array<keyof typeof DIFFICULTY_PRESETS>).map((key) => {
            const p = DIFFICULTY_PRESETS[key];
            const active = state.settings.difficulty.preset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    difficulty: {
                      preset: key,
                      oxygenMultiplier: p.oxygenMultiplier,
                      foodMultiplier: p.foodMultiplier,
                    },
                  })
                }
                className={`hud-pill ${active ? 'hud-pill-active' : ''}`}
              >
                {p.labelPl}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
          <div>
            <label className="block text-[var(--text-muted)] mb-1">Mnożnik tlenu (O₂)</label>
            <input
              type="number"
              step="0.25"
              min="0.25"
              max="3"
              value={state.settings.difficulty.oxygenMultiplier}
              onChange={(e) =>
                onUpdateSettings({
                  difficulty: {
                    ...state.settings.difficulty,
                    preset: 'custom',
                    oxygenMultiplier: Math.max(0.1, Number(e.target.value) || 1),
                  },
                })
              }
              className="hud-input w-full px-3 py-1.5 font-mono-num"
            />
          </div>
          <div>
            <label className="block text-[var(--text-muted)] mb-1">Mnożnik jedzenia (kcal)</label>
            <input
              type="number"
              step="0.25"
              min="0.25"
              max="3"
              value={state.settings.difficulty.foodMultiplier}
              onChange={(e) =>
                onUpdateSettings({
                  difficulty: {
                    ...state.settings.difficulty,
                    preset: 'custom',
                    foodMultiplier: Math.max(0.1, Number(e.target.value) || 1),
                  },
                })
              }
              className="hud-input w-full px-3 py-1.5 font-mono-num"
            />
          </div>
        </div>
      </section>

      {/* Asteroidy (Spaced Out!) */}
      <section className="hud-panel p-4 space-y-3">
        <h2 className="text-sm font-bold text-[var(--text)]">Asteroidy (Spaced Out!)</h2>
        <div className="space-y-2">
          {state.asteroids.map((ast) => (
            <div
              key={ast.id}
              className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)] text-xs"
            >
              <div>
                <div className="font-semibold text-[var(--text)]">{ast.name}</div>
                <div className="text-[11px] text-[var(--text-dim)]">
                  {state.zones.filter((z) => z.asteroidId === ast.id).length} obszarów
                </div>
              </div>
              {state.asteroids.length > 1 && (
                <button
                  type="button"
                  className="hud-btn !p-1.5 hover:!text-[#fca5a5]"
                  onClick={() => onDeleteAsteroid(ast.id)}
                  title="Usuń asteroidę"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newAstName.trim()) return;
            onAddAsteroid(newAstName.trim());
            setNewAstName('');
          }}
        >
          <input
            type="text"
            value={newAstName}
            onChange={(e) => setNewAstName(e.target.value)}
            placeholder="Nazwa nowej asteroidy..."
            className="hud-input flex-1 px-3 py-1.5 text-xs"
          />
          <button type="submit" className="hud-btn hud-btn-primary">
            <Plus size={14} /> Dodaj
          </button>
        </form>
      </section>

      {/* Własny katalog */}
      {state.customCatalog.length > 0 && (
        <section className="hud-panel p-4 space-y-2">
          <h2 className="text-sm font-bold text-[var(--text)]">Twoje własne wpisy ({state.customCatalog.length})</h2>
          {state.customCatalog.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between p-2.5 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)] text-xs"
            >
              <span className="font-medium text-[var(--text)]">{item.namePl}</span>
              <button
                type="button"
                className="hud-btn !p-1.5 hover:!text-[#fca5a5]"
                onClick={() => onDeleteCustomCatalog(item.id)}
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </section>
      )}

      {/* Reset / Zarządzanie danymi */}
      <section className="hud-panel p-4 space-y-3">
        <h2 className="text-sm font-bold text-[var(--text)]">Kopia i reset danych</h2>
        <p className="text-xs text-[var(--text-muted)]">
          Wszystkie dane zapisują się automatycznie w Twojej przeglądarce (`localStorage`). Możesz przenieść je między urządzeniami przyciskami Eksport/Import JSON w górnym pasku.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="hud-btn" onClick={onResetToDemo}>
            <RotateCcw size={13} />
            Przywróć kolonię demo
          </button>
          <button type="button" className="hud-btn hud-btn-danger" onClick={onResetToEmpty}>
            <Trash2 size={13} />
            Wyczyść do pustej kolonii
          </button>
        </div>
      </section>
    </div>
  );
}

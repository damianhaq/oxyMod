import { useRef, useState } from 'react';
import {
  Download,
  Upload,
  Layers,
  ChevronDown,
  FolderKanban,
  Menu,
  X,
} from 'lucide-react';
import type { ActiveScope, ColonyState, NameDisplayMode, TimeDisplayUnit, ZoneTag } from '../types/oni';
import { ZONE_TAG_META } from '../data/resources';
import { COLONY_PRESETS } from '../data/presets';

interface HeaderBarProps {
  state: ColonyState;
  standardDupes: number;
  bionicDupes: number;
  onChangeScope: (scope: ActiveScope) => void;
  onChangeTimeUnit: (unit: TimeDisplayUnit) => void;
  onChangeNameMode: (mode: NameDisplayMode) => void;
  onLoadPreset: (presetId: string) => void;
  onExportJson: () => void;
  onImportJson: (text: string) => void;
  onToggleMobileMenu: () => void;
  mobileMenuOpen: boolean;
}

export function HeaderBar({
  state,
  standardDupes,
  bionicDupes,
  onChangeScope,
  onChangeTimeUnit,
  onChangeNameMode,
  onLoadPreset,
  onExportJson,
  onImportJson,
  onToggleMobileMenu,
  mobileMenuOpen,
}: HeaderBarProps) {
  const [scopeOpen, setScopeOpen] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const scopeLabel = (() => {
    const s = state.scope;
    if (s.type === 'colony') return 'Cała kolonia';
    const ast = state.asteroids.find((a) => a.id === s.asteroidId);
    if (s.type === 'asteroid') return ast?.name ?? 'Asteroida';
    if (s.type === 'tag') {
      const count = state.zones.filter((z) => z.asteroidId === s.asteroidId && z.tag === s.tag).length;
      return `${ZONE_TAG_META[s.tag].labelPl} (${count})`;
    }
    if (s.zoneIds.length === 1) {
      const z = state.zones.find((item) => item.id === s.zoneIds[0]);
      return z?.name ?? '1 obszar';
    }
    return `Wybrane obszary (${s.zoneIds.length})`;
  })();

  const activeAstId =
    state.scope.type === 'colony' ? state.asteroids[0]?.id ?? '' : state.scope.asteroidId;
  const astZones = state.zones.filter((z) => z.asteroidId === activeAstId);
  const availableTags = Array.from(new Set(astZones.map((z) => z.tag))) as ZoneTag[];

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-[var(--border)] bg-[rgba(12,18,25,0.92)] backdrop-blur-md px-3 lg:px-5 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          id="btn-mobile-menu"
          className="lg:hidden hud-btn !p-2"
          onClick={onToggleMobileMenu}
          aria-label="Otwórz menu"
        >
          {mobileMenuOpen ? <X size={17} /> : <Menu size={17} />}
        </button>

        {/* Selektor zakresu (Kolonia / Asteroida / Grupa / Obszar) */}
        <div className="relative">
          <button
            type="button"
            id="btn-scope-selector"
            onClick={() => {
              setScopeOpen((v) => !v);
              setPresetsOpen(false);
            }}
            className="hud-btn max-w-[260px] sm:max-w-[320px] !bg-[var(--surface)]"
          >
            <Layers size={14} className="text-[var(--cyan)] shrink-0" />
            <span className="truncate">{scopeLabel}</span>
            <span className="hidden sm:inline text-[11px] font-mono-num text-[var(--text-muted)] shrink-0">
              · {standardDupes + bionicDupes} dup.
            </span>
            <ChevronDown size={14} className="text-[var(--text-muted)] shrink-0" />
          </button>

          {scopeOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setScopeOpen(false)} />
              <div className="absolute left-0 mt-2 w-72 z-50 hud-panel p-2 shadow-2xl max-h-[75vh] overflow-y-auto">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-dim)] px-2 py-1 font-semibold">
                  Zakres obliczeń
                </div>

                {state.asteroids.length > 1 && (
                  <button
                    type="button"
                    className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between hover:bg-[var(--surface-hover)] cursor-pointer ${
                      state.scope.type === 'colony' ? 'bg-[var(--cyan-soft)] text-[#e0f2fe]' : ''
                    }`}
                    onClick={() => {
                      onChangeScope({ type: 'colony' });
                      setScopeOpen(false);
                    }}
                  >
                    <span>Cała kolonia (suma asteroid)</span>
                    <span className="text-[10px] font-mono-num text-[var(--text-muted)]">
                      {state.asteroids.length} ast.
                    </span>
                  </button>
                )}

                {state.asteroids.map((ast) => {
                  const isAstActive =
                    state.scope.type === 'asteroid' && state.scope.asteroidId === ast.id;
                  return (
                    <button
                      key={ast.id}
                      type="button"
                      className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs flex items-center justify-between hover:bg-[var(--surface-hover)] cursor-pointer ${
                        isAstActive ? 'bg-[var(--cyan-soft)] text-[#e0f2fe]' : ''
                      }`}
                      onClick={() => {
                        onChangeScope({ type: 'asteroid', asteroidId: ast.id });
                        setScopeOpen(false);
                      }}
                    >
                      <span className="truncate">{ast.name}</span>
                      <span className="text-[10px] font-mono-num text-[var(--text-muted)]">
                        cała
                      </span>
                    </button>
                  );
                })}

                {availableTags.length > 0 && (
                  <>
                    <div className="border-t border-[var(--border)] my-1.5" />
                    <div className="text-[11px] uppercase tracking-wider text-[var(--text-dim)] px-2 py-1 font-semibold">
                      Grupy obszarów (razem)
                    </div>
                    <div className="flex flex-wrap gap-1 px-1.5 pb-1">
                      {availableTags.map((tag) => {
                        const cnt = astZones.filter((z) => z.tag === tag).length;
                        const active =
                          state.scope.type === 'tag' &&
                          state.scope.asteroidId === activeAstId &&
                          state.scope.tag === tag;
                        return (
                          <button
                            key={tag}
                            type="button"
                            className={`hud-pill !py-1 !px-2 !text-[11px] ${active ? 'hud-pill-active' : ''}`}
                            onClick={() => {
                              onChangeScope({ type: 'tag', asteroidId: activeAstId, tag });
                              setScopeOpen(false);
                            }}
                          >
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ background: ZONE_TAG_META[tag].color }}
                            />
                            {ZONE_TAG_META[tag].labelPl} ({cnt})
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}

                <div className="border-t border-[var(--border)] my-1.5" />
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-dim)] px-2 py-1 font-semibold">
                  Pojedynczy obszar
                </div>
                {astZones.map((zone) => {
                  const active =
                    state.scope.type === 'zones' &&
                    state.scope.zoneIds.length === 1 &&
                    state.scope.zoneIds[0] === zone.id;
                  return (
                    <button
                      key={zone.id}
                      type="button"
                      className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs flex items-center gap-2 hover:bg-[var(--surface-hover)] cursor-pointer ${
                        active ? 'bg-[var(--cyan-soft)] text-[#e0f2fe]' : ''
                      } ${!zone.enabled ? 'opacity-50' : ''}`}
                      onClick={() => {
                        onChangeScope({
                          type: 'zones',
                          asteroidId: zone.asteroidId,
                          zoneIds: [zone.id],
                        });
                        setScopeOpen(false);
                      }}
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ background: zone.color }}
                      />
                      <span className="truncate flex-1">{zone.name}</span>
                      {!zone.enabled && (
                        <span className="text-[10px] text-[var(--amber)]">wył.</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Przełącznik jednostek: / cykl | / s */}
        <div
          className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-accent)] p-0.5"
          role="group"
          aria-label="Jednostka czasu"
        >
          <button
            type="button"
            id="btn-unit-cycle"
            onClick={() => onChangeTimeUnit('cycle')}
            className={`px-2.5 py-1 rounded-md text-xs font-mono-num font-medium cursor-pointer transition-colors ${
              state.settings.timeUnit === 'cycle'
                ? 'bg-[var(--cyan)] text-[#06111a]'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            / cykl
          </button>
          <button
            type="button"
            id="btn-unit-second"
            onClick={() => onChangeTimeUnit('second')}
            className={`px-2.5 py-1 rounded-md text-xs font-mono-num font-medium cursor-pointer transition-colors ${
              state.settings.timeUnit === 'second'
                ? 'bg-[var(--cyan)] text-[#06111a]'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            / s
          </button>
        </div>
      </div>

      {/* Prawa strona: PL | PL+EN, Szablony, JSON */}
      <div className="flex items-center gap-2">
        <div
          className="hidden sm:inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-accent)] p-0.5"
          role="group"
          aria-label="Tryb nazw"
        >
          <button
            type="button"
            id="btn-lang-pl"
            onClick={() => onChangeNameMode('pl')}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
              state.settings.nameMode === 'pl'
                ? 'bg-[var(--surface-hover)] text-[var(--text)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            PL
          </button>
          <button
            type="button"
            id="btn-lang-plen"
            onClick={() => onChangeNameMode('pl_en')}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
              state.settings.nameMode === 'pl_en'
                ? 'bg-[var(--surface-hover)] text-[var(--text)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            PL+EN
          </button>
        </div>

        {/* Szablony kolonii */}
        <div className="relative">
          <button
            type="button"
            id="btn-presets"
            onClick={() => {
              setPresetsOpen((v) => !v);
              setScopeOpen(false);
            }}
            className="hud-btn"
          >
            <FolderKanban size={14} />
            <span className="hidden md:inline">Szablony</span>
          </button>

          {presetsOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setPresetsOpen(false)} />
              <div className="absolute right-0 mt-2 w-80 z-50 hud-panel p-2 shadow-2xl">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-dim)] px-2 py-1 font-semibold">
                  Załaduj szablon kolonii
                </div>
                {COLONY_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`w-full text-left px-2.5 py-2 rounded-lg hover:bg-[var(--surface-hover)] cursor-pointer transition-colors ${
                      state.activePresetId === preset.id ? 'bg-[var(--cyan-soft)]' : ''
                    }`}
                    onClick={() => {
                      onLoadPreset(preset.id);
                      setPresetsOpen(false);
                    }}
                  >
                    <div className="text-xs font-semibold text-[var(--text)]">{preset.namePl}</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                      {preset.descriptionPl}
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          id="btn-export-json"
          onClick={onExportJson}
          className="hud-btn"
          title="Eksportuj kolonię do pliku JSON"
        >
          <Download size={14} />
          <span className="hidden xl:inline">Eksport</span>
        </button>

        <button
          type="button"
          id="btn-import-json"
          onClick={() => fileRef.current?.click()}
          className="hud-btn"
          title="Importuj kolonię z pliku JSON"
        >
          <Upload size={14} />
          <span className="hidden xl:inline">Import</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                onImportJson(reader.result);
              }
            };
            reader.readAsText(file);
            e.target.value = '';
          }}
        />
      </div>
    </header>
  );
}

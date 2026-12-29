import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, SlidersHorizontal, ArrowLeftRight } from 'lucide-react';
import type {
  AppView,
  CatalogEntry,
  ResourceCategory,
  Zone,
} from './types/oni';
import { colonyReducer } from './state/colonyReducer';
import {
  exportColonyJson,
  importColonyJson,
  loadColonyState,
  saveColonyState,
} from './engine/storage';
import { calculateBalance } from './engine/calculator';
import { getCatalogEntry } from './data/catalog';
import {
  COLONY_PRESETS,
  createDemoColonyState,
  createEmptyColonyState,
} from './data/presets';
import { DUPLICANT_DEFAULT_BIONIC, DUPLICANT_DEFAULT_STANDARD } from './data/duplicants';
import { getResourceDef } from './data/resources';
import { formatCyclesRemaining } from './engine/units';
import { SidebarNav } from './components/SidebarNav';
import { HeaderBar } from './components/HeaderBar';
import { KpiSummary } from './components/KpiSummary';
import { ResourceBalanceTable } from './components/ResourceBalanceTable';
import { ResourceDetailDrawer } from './components/ResourceDetailDrawer';
import { ZonesView } from './components/ZonesView';
import { ZoneModal } from './components/ZoneModal';
import { FlowMapView } from './components/FlowMapView';
import { DuplicantsView } from './components/DuplicantsView';
import { EntriesView } from './components/EntriesView';
import { CatalogPickerModal } from './components/CatalogPickerModal';
import { CustomEntryModal } from './components/CustomEntryModal';
import { SettingsView } from './components/SettingsView';

const VALID_VIEWS: AppView[] = [
  'balance',
  'zones',
  'flows',
  'duplicants',
  'buildings',
  'bio',
  'geysers',
  'settings',
];

function getInitialViewFromHash(): AppView {
  const hash = window.location.hash.replace('#', '') as AppView;
  return VALID_VIEWS.includes(hash) ? hash : 'balance';
}

export default function App() {
  const [state, dispatch] = useReducer(colonyReducer, undefined, loadColonyState);
  const [activeView, setActiveView] = useState<AppView>(getInitialViewFromHash);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Filtry głównej tabeli Bilans
  const [categoryFilter, setCategoryFilter] = useState<ResourceCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'deficit' | 'intermediate'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedResourceId, setSelectedResourceId] = useState<string | null>(null);

  // Modale
  const [zoneModalState, setZoneModalState] = useState<{ open: boolean; editing?: Zone }>({
    open: false,
  });
  const [pickerState, setPickerState] = useState<{
    open: boolean;
    kinds: CatalogEntry['kind'][];
    targetZoneId?: string;
  }>({ open: false, kinds: ['building', 'custom'] });
  const [customModalOpen, setCustomModalOpen] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (text: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  // Zapis do localStorage
  useEffect(() => {
    saveColonyState(state);
  }, [state]);

  // Synchronizacja widoku z hash (bezpieczne dla GitHub Pages!)
  useEffect(() => {
    if (window.location.hash !== `#${activeView}`) {
      window.history.replaceState(null, '', `#${activeView}`);
    }
  }, [activeView]);

  // Skrót / lub Ctrl+K do wyszukiwarki
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if ((e.key === '/' && !inInput) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        setActiveView('balance');
        window.setTimeout(() => searchInputRef.current?.focus(), 20);
      }
      if (e.key === 'Escape') {
        setZoneModalState({ open: false });
        setPickerState((p) => ({ ...p, open: false }));
        setCustomModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const result = useMemo(() => calculateBalance(state), [state]);

  const activeAstId =
    state.scope.type === 'colony' ? state.asteroids[0]?.id ?? '' : state.scope.asteroidId;
  const activeAstZones = useMemo(
    () => state.zones.filter((z) => z.asteroidId === activeAstId),
    [state.zones, activeAstId]
  );
  const defaultZoneId =
    state.scope.type === 'zones' && state.scope.zoneIds[0]
      ? state.scope.zoneIds[0]
      : activeAstZones[0]?.id ?? '';

  // Najpilniejsze zapasy do paska alertów
  const criticalRunways = useMemo(
    () =>
      result.deficitIds
        .map((id) => result.resources[id]!)
        .filter((r) => r.cyclesRemaining !== undefined && r.cyclesRemaining < 30)
        .sort((a, b) => (a.cyclesRemaining ?? 999) - (b.cyclesRemaining ?? 999))
        .slice(0, 3),
    [result]
  );

  const selectedSummary =
    selectedResourceId && result.resources[selectedResourceId]
      ? result.resources[selectedResourceId]!
      : null;

  const handleLoadPreset = (presetId: string) => {
    const preset = COLONY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const next = preset.create();
    // Zachowaj preferencje językowe i jednostki
    next.settings = {
      ...next.settings,
      timeUnit: state.settings.timeUnit,
      nameMode: state.settings.nameMode,
    };
    dispatch({ type: 'LOAD_STATE', state: next });
    setSelectedResourceId(presetId === 'empty' ? null : 'water');
    showToast(`Załadowano szablon: ${preset.namePl}`);
  };

  const handleExportJson = () => {
    const json = exportColonyJson(state);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `oxymod-kolonia-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Wyeksportowano kolonię do pliku JSON.');
  };

  const handleImportJson = (text: string) => {
    const res = importColonyJson(text);
    if ('error' in res) {
      showToast(res.error, 'error');
      return;
    }
    dispatch({ type: 'LOAD_STATE', state: res.state });
    showToast('Zaimportowano kolonię z pliku JSON.');
  };

  const handleAddCatalogItem = (item: CatalogEntry, zoneId: string) => {
    let zone = state.zones.find((z) => z.id === zoneId);
    if (!zone) {
      const targetAstId = activeAstId || state.asteroids[0]!.id;
      const newZoneId = `zone_${Date.now().toString(36)}_auto`;
      zone = {
        id: newZoneId,
        asteroidId: targetAstId,
        name: item.kind === 'plant' ? 'Farma #1' : item.kind === 'critter' ? 'Ranczo #1' : 'Ogólne / baza',
        tag: item.kind === 'plant' ? 'farms' : item.kind === 'critter' ? 'ranches' : 'custom',
        color: item.kind === 'plant' ? '#22c55e' : item.kind === 'critter' ? '#f59e0b' : '#38bdf8',
        enabled: true,
        x: 120,
        y: 120,
      };
      dispatch({
        type: 'LOAD_STATE',
        state: {
          ...state,
          zones: [...state.zones, zone],
          entries: [
            ...state.entries,
            {
              id: `ent_${Date.now().toString(36)}`,
              asteroidId: zone.asteroidId,
              zoneId: zone.id,
              catalogId: item.id,
              kind: item.kind === 'custom' ? 'custom' : item.kind,
              count: 1,
              uptimePct: item.defaultUptimePct,
              enabled: true,
              recipeId: item.recipes?.[0]?.id,
              domesticated: item.kind === 'plant' ? true : undefined,
              growthMultiplier: item.kind === 'plant' ? 1 : undefined,
              tamed: item.kind === 'critter' ? true : undefined,
              geyserParams: item.defaultGeyser ? { ...item.defaultGeyser } : undefined,
            },
          ],
        },
      });
      showToast(`Utworzono obszar „${zone.name}” i dodano „${item.namePl}”.`);
      return;
    }

    dispatch({
      type: 'ADD_ENTRY',
      entry: {
        asteroidId: zone.asteroidId,
        zoneId: zone.id,
        catalogId: item.id,
        kind: item.kind === 'custom' ? 'custom' : item.kind,
        count: 1,
        uptimePct: item.defaultUptimePct,
        enabled: true,
        recipeId: item.recipes?.[0]?.id,
        domesticated: item.kind === 'plant' ? true : undefined,
        growthMultiplier: item.kind === 'plant' ? 1 : undefined,
        tamed: item.kind === 'critter' ? true : undefined,
        geyserParams: item.defaultGeyser ? { ...item.defaultGeyser } : undefined,
      },
    });
    showToast(`Dodano „${item.namePl}” do: ${zone.name}`);
  };

  const handleAddSuggested = (catalogId: string) => {
    const item = getCatalogEntry(catalogId, state.customCatalog);
    if (!item) return;
    handleAddCatalogItem(item, defaultZoneId);
  };

  const handleSaveCustomCatalog = (item: CatalogEntry) => {
    dispatch({ type: 'ADD_CUSTOM_CATALOG', item });
    handleAddCatalogItem(item, defaultZoneId);
  };

  return (
    <div className="min-h-screen flex">
      <SidebarNav
        activeView={activeView}
        onSelect={setActiveView}
        deficitCount={result.deficitIds.length}
        intermediateCount={result.intermediateIds.length}
        zoneCount={activeAstZones.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <HeaderBar
          state={state}
          standardDupes={result.standardDupesCount}
          bionicDupes={result.bionicDupesCount}
          onChangeScope={(scope) => dispatch({ type: 'SET_SCOPE', scope })}
          onChangeTimeUnit={(timeUnit) =>
            dispatch({ type: 'UPDATE_SETTINGS', patch: { timeUnit } })
          }
          onChangeNameMode={(nameMode) =>
            dispatch({ type: 'UPDATE_SETTINGS', patch: { nameMode } })
          }
          onLoadPreset={handleLoadPreset}
          onExportJson={handleExportJson}
          onImportJson={handleImportJson}
          onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
          mobileMenuOpen={mobileMenuOpen}
        />

        <main className="flex-1 p-3.5 lg:p-5 space-y-4 max-w-[1600px] w-full mx-auto">
          {/* Baner trybu „Co jeśli?” */}
          {state.whatIf.enabled && (
            <div className="p-2.5 px-3.5 rounded-lg bg-[var(--cyan-soft)] border border-[rgba(56,189,248,0.4)] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-[#e0f2fe]">
                <SlidersHorizontal size={14} className="text-[var(--cyan)]" />
                <span>
                  Aktywna symulacja <strong>„Co jeśli?”</strong> — liczby zawierają tymczasowe modyfikatory.
                </span>
              </div>
              <button
                type="button"
                className="hud-btn !py-1 !text-[11px]"
                onClick={() => dispatch({ type: 'RESET_WHAT_IF' })}
              >
                Wyłącz symulację
              </button>
            </div>
          )}

          {/* Widok: BILANS */}
          {activeView === 'balance' && (
            <div className="space-y-4">
              {state.entries.length === 0 ? (
                <section className="hud-panel p-10 text-center space-y-4">
                  <div className="mx-auto w-12 h-12 rounded-2xl bg-[var(--cyan-soft)] border border-[rgba(56,189,248,0.35)] flex items-center justify-center">
                    <ArrowLeftRight size={22} className="text-[var(--cyan)]" />
                  </div>
                  <div className="space-y-1 max-w-md mx-auto">
                    <h1 className="text-lg font-bold text-[var(--text)]">
                      Twoja kolonia jest pusta
                    </h1>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      Zacznij od zbudowania własnych obszarów (np. Farmy, Kuchnia, SPOM) i połączenia ich liniami na planszy przepływów albo dodaj pierwszych Duplikantów.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      id="empty-btn-flows"
                      className="hud-btn hud-btn-primary !py-2 !px-4"
                      onClick={() => setActiveView('flows')}
                    >
                      Otwórz planszę przepływów
                    </button>
                    <button
                      type="button"
                      id="empty-btn-add-zone"
                      className="hud-btn !py-2 !px-4"
                      onClick={() => setZoneModalState({ open: true })}
                    >
                      + Nowy obszar
                    </button>
                    <button
                      type="button"
                      id="empty-btn-dupes"
                      className="hud-btn !py-2 !px-4"
                      onClick={() => setActiveView('duplicants')}
                    >
                      + Dodaj Duplikantów
                    </button>
                  </div>
                  <p className="text-[11px] text-[var(--text-dim)]">
                    Chcesz najpierw zobaczyć gotowy przykład? Otwórz menu <strong>Szablony</strong> w górnym pasku.
                  </p>
                </section>
              ) : (
                <>
                  <KpiSummary
                    result={result}
                    timeUnit={state.settings.timeUnit}
                    onQuickFilter={({ category, status, selectResourceId }) => {
                      if (category) setCategoryFilter(category as ResourceCategory | 'all');
                      if (status) setStatusFilter(status as 'all' | 'active' | 'deficit' | 'intermediate');
                      if (selectResourceId) setSelectedResourceId(selectResourceId);
                    }}
                  />

                  {(criticalRunways.length > 0 || result.intermediateIds.length > 0) && (
                    <div className="flex flex-wrap items-center gap-2">
                      {criticalRunways.map((r) => {
                        const def = getResourceDef(r.resourceId);
                        const isCritical = (r.cyclesRemaining ?? 99) < 10;
                        return (
                          <button
                            key={r.resourceId}
                            type="button"
                            onClick={() => setSelectedResourceId(r.resourceId)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border cursor-pointer ${
                              isCritical
                                ? 'bg-[var(--red-soft)] border-[rgba(239,68,68,0.4)] text-[#fecaca]'
                                : 'bg-[var(--amber-soft)] border-[rgba(245,158,11,0.4)] text-[#fde68a]'
                            }`}
                          >
                            <AlertTriangle size={11} />
                            <span>
                              {def.namePl}:{' '}
                              <strong className="font-mono-num">
                                {formatCyclesRemaining(r.cyclesRemaining ?? 0)}
                              </strong>
                            </span>
                          </button>
                        );
                      })}

                      {result.intermediateIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveView('flows')}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border border-[rgba(245,158,11,0.3)] bg-[rgba(245,158,11,0.08)] text-[#fcd34d] hover:bg-[var(--amber-soft)] cursor-pointer transition-colors"
                        >
                          <ArrowLeftRight size={11} />
                          <span>
                            {result.intermediateIds.length} półproduktów w obiegu — otwórz planszę przepływów
                          </span>
                        </button>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_308px] 2xl:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
                    <ResourceBalanceTable
                      result={result}
                      timeUnit={state.settings.timeUnit}
                      nameMode={state.settings.nameMode}
                      selectedResourceId={selectedResourceId}
                      categoryFilter={categoryFilter}
                      statusFilter={statusFilter}
                      searchQuery={searchQuery}
                      onSelectResource={setSelectedResourceId}
                      onChangeCategory={setCategoryFilter}
                      onChangeStatus={setStatusFilter}
                      onChangeSearch={setSearchQuery}
                      onSetStock={(resourceId, baseAmount) =>
                        dispatch({ type: 'SET_STOCK', resourceId, baseAmount })
                      }
                      searchInputRef={searchInputRef}
                    />

                    <div className="hidden xl:block">
                      <ResourceDetailDrawer
                        summary={selectedSummary}
                        timeUnit={state.settings.timeUnit}
                        nameMode={state.settings.nameMode}
                        enabledDlcs={state.settings.enabledDlcs}
                        customCatalog={state.customCatalog}
                        onClose={() => setSelectedResourceId(null)}
                        onAddSuggested={handleAddSuggested}
                      />
                    </div>
                  </div>

                  {selectedSummary && (
                    <div className="xl:hidden">
                      <ResourceDetailDrawer
                        summary={selectedSummary}
                        timeUnit={state.settings.timeUnit}
                        nameMode={state.settings.nameMode}
                        enabledDlcs={state.settings.enabledDlcs}
                        customCatalog={state.customCatalog}
                        onClose={() => setSelectedResourceId(null)}
                        onAddSuggested={handleAddSuggested}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Widok: OBSZARY */}
          {activeView === 'zones' && (
            <ZonesView
              state={state}
              timeUnit={state.settings.timeUnit}
              onAddZone={() => setZoneModalState({ open: true })}
              onEditZone={(zone) => setZoneModalState({ open: true, editing: zone })}
              onToggleZone={(zoneId) => dispatch({ type: 'TOGGLE_ZONE', zoneId })}
              onDuplicateZone={(zoneId) => {
                dispatch({ type: 'DUPLICATE_ZONE', zoneId });
                showToast('Zduplikowano obszar wraz z jego wpisami.');
              }}
              onDeleteZone={(zoneId) => {
                const fallback = activeAstZones.find((z) => z.id !== zoneId)?.id;
                dispatch({ type: 'DELETE_ZONE', zoneId, moveToZoneId: fallback });
                showToast('Usunięto obszar.');
              }}
              onInspectZone={(scope) => {
                dispatch({ type: 'SET_SCOPE', scope });
                setActiveView('balance');
              }}
            />
          )}

          {/* Widok: PRZEPŁYWY (interaktywna plansza obszarów) */}
          {activeView === 'flows' && (
            <FlowMapView
              state={state}
              result={result}
              timeUnit={state.settings.timeUnit}
              onAddZone={() => setZoneModalState({ open: true })}
              onEditZone={(zone) => setZoneModalState({ open: true, editing: zone })}
              onToggleZone={(zoneId) => dispatch({ type: 'TOGGLE_ZONE', zoneId })}
              onMoveZone={(zoneId, x, y) => dispatch({ type: 'MOVE_ZONE', zoneId, x, y })}
              onSetZonePositions={(positions) =>
                dispatch({ type: 'SET_ZONE_POSITIONS', positions })
              }
              onAddItemToZone={(zoneId) =>
                setPickerState({
                  open: true,
                  kinds: ['building', 'plant', 'critter', 'geyser', 'custom'],
                  targetZoneId: zoneId,
                })
              }
              onAddConnection={(connection) => {
                dispatch({ type: 'ADD_CONNECTION', connection });
                showToast('Dodano połączenie między obszarami.');
              }}
              onAddConnectionsBatch={(connections) => {
                dispatch({ type: 'ADD_CONNECTIONS_BATCH', connections });
                showToast(`Połączono ${connections.length} wykrytych przepływów.`);
              }}
              onUpdateConnection={(connectionId, patch) => {
                dispatch({ type: 'UPDATE_CONNECTION', connectionId, patch });
                showToast('Zaktualizowano połączenie.');
              }}
              onDeleteConnection={(connectionId) => {
                dispatch({ type: 'DELETE_CONNECTION', connectionId });
                showToast('Usunięto połączenie.');
              }}
              onUpdateWhatIf={(patch) => dispatch({ type: 'SET_WHAT_IF', patch })}
              onResetWhatIf={() => dispatch({ type: 'RESET_WHAT_IF' })}
              onSelectResource={(resId) => {
                setSelectedResourceId(resId);
                setActiveView('balance');
              }}
            />
          )}

          {/* Widok: DUPLIKANCI */}
          {activeView === 'duplicants' && (
            <DuplicantsView
              state={state}
              onAddGroup={(kind, zoneId) => {
                const zone = state.zones.find((z) => z.id === zoneId);
                if (!zone) {
                  const targetAstId = activeAstId || state.asteroids[0]!.id;
                  const newZone: Zone = {
                    id: `zone_${Date.now().toString(36)}_liv`,
                    asteroidId: targetAstId,
                    name: 'Sektor mieszkalny',
                    tag: 'living',
                    color: '#94a3b8',
                    enabled: true,
                    x: 120,
                    y: 120,
                  };
                  dispatch({
                    type: 'LOAD_STATE',
                    state: {
                      ...state,
                      zones: [...state.zones, newZone],
                      entries: [
                        ...state.entries,
                        {
                          id: `ent_${Date.now().toString(36)}`,
                          asteroidId: newZone.asteroidId,
                          zoneId: newZone.id,
                          catalogId: kind === 'bionic' ? 'duplicant_bionic' : 'duplicant_standard',
                          kind: 'duplicant_group',
                          label: kind === 'bionic' ? 'Bionicy (Bionic)' : 'Załoga główna',
                          count: 1,
                          uptimePct: 100,
                          enabled: true,
                          duplicantConfig:
                            kind === 'bionic'
                              ? { ...DUPLICANT_DEFAULT_BIONIC }
                              : { ...DUPLICANT_DEFAULT_STANDARD },
                        },
                      ],
                    },
                  });
                  showToast('Utworzono obszar „Sektor mieszkalny” i dodano Duplikanta.');
                  return;
                }
                dispatch({
                  type: 'ADD_ENTRY',
                  entry: {
                    asteroidId: zone.asteroidId,
                    zoneId: zone.id,
                    catalogId: kind === 'bionic' ? 'duplicant_bionic' : 'duplicant_standard',
                    kind: 'duplicant_group',
                    label: kind === 'bionic' ? 'Bionicy (Bionic)' : 'Nowa grupa Duplikantów',
                    count: 1,
                    uptimePct: 100,
                    enabled: true,
                    duplicantConfig:
                      kind === 'bionic'
                        ? { ...DUPLICANT_DEFAULT_BIONIC }
                        : { ...DUPLICANT_DEFAULT_STANDARD },
                  },
                });
              }}
              onUpdateEntry={(entryId, patch) =>
                dispatch({ type: 'UPDATE_ENTRY', entryId, patch })
              }
              onDeleteEntry={(entryId) => dispatch({ type: 'DELETE_ENTRY', entryId })}
            />
          )}

          {/* Widok: BUDYNKI */}
          {activeView === 'buildings' && (
            <EntriesView
              title="Budynki i maszyny"
              subtitle="Ustaw ilość, aktywność (uptime), recepturę oraz przypisanie do obszaru. Własne wpisy pozwolą dodać dowolną maszynę."
              kinds={['building', 'custom']}
              state={state}
              onOpenPicker={() => setPickerState({ open: true, kinds: ['building', 'custom'] })}
              onOpenCustomModal={() => setCustomModalOpen(true)}
              onUpdateEntry={(entryId, patch) =>
                dispatch({ type: 'UPDATE_ENTRY', entryId, patch })
              }
              onDeleteEntry={(entryId) => dispatch({ type: 'DELETE_ENTRY', entryId })}
            />
          )}

          {/* Widok: FARMY I RANCZA */}
          {activeView === 'bio' && (
            <EntriesView
              title="Farmy i Rancza"
              subtitle="Zarządzaj roślinami (udomowione vs dzikie, Grubgrub/Nawóz) i zwierzętami (oswojone vs dzikie)."
              kinds={['plant', 'critter']}
              state={state}
              onOpenPicker={() => setPickerState({ open: true, kinds: ['plant', 'critter'] })}
              onUpdateEntry={(entryId, patch) =>
                dispatch({ type: 'UPDATE_ENTRY', entryId, patch })
              }
              onDeleteEntry={(entryId) => dispatch({ type: 'DELETE_ENTRY', entryId })}
            />
          )}

          {/* Widok: GEJZERY */}
          {activeView === 'geysers' && (
            <EntriesView
              title="Gejzery, wentyle i wulkany"
              subtitle="Przepisz liczby prosto z analizatora w grze — kalkulator wylicza średnią z uwzględnieniem erupcji i dormancji."
              kinds={['geyser']}
              state={state}
              onOpenPicker={() => setPickerState({ open: true, kinds: ['geyser'] })}
              onUpdateEntry={(entryId, patch) =>
                dispatch({ type: 'UPDATE_ENTRY', entryId, patch })
              }
              onDeleteEntry={(entryId) => dispatch({ type: 'DELETE_ENTRY', entryId })}
            />
          )}

          {/* Widok: USTAWIENIA */}
          {activeView === 'settings' && (
            <SettingsView
              state={state}
              onUpdateSettings={(patch) => dispatch({ type: 'UPDATE_SETTINGS', patch })}
              onAddAsteroid={(name) => {
                dispatch({ type: 'ADD_ASTEROID', name });
                showToast(`Dodano asteroidę: ${name}`);
              }}
              onDeleteAsteroid={(asteroidId) =>
                dispatch({ type: 'DELETE_ASTEROID', asteroidId })
              }
              onDeleteCustomCatalog={(catalogId) =>
                dispatch({ type: 'DELETE_CUSTOM_CATALOG', catalogId })
              }
              onResetToEmpty={() => {
                dispatch({ type: 'LOAD_STATE', state: createEmptyColonyState() });
                setSelectedResourceId(null);
                showToast('Wyczyszczono do pustej kolonii.');
              }}
              onResetToDemo={() => {
                dispatch({ type: 'LOAD_STATE', state: createDemoColonyState() });
                setSelectedResourceId('water');
                showToast('Przywrócono kolonię demonstracyjną.');
              }}
            />
          )}
        </main>
      </div>

      {/* Modale */}
      {zoneModalState.open && (
        <ZoneModal
          initial={zoneModalState.editing}
          asteroidId={activeAstId}
          onSave={(data) => {
            if (zoneModalState.editing) {
              dispatch({
                type: 'UPDATE_ZONE',
                zoneId: zoneModalState.editing.id,
                patch: data,
              });
              showToast(`Zaktualizowano obszar: ${data.name}`);
            } else {
              dispatch({
                type: 'ADD_ZONE',
                zone: {
                  asteroidId: activeAstId,
                  name: data.name,
                  tag: data.tag,
                  color: data.color,
                  enabled: true,
                  notes: data.notes,
                },
              });
              showToast(`Utworzono obszar: ${data.name}`);
            }
          }}
          onClose={() => setZoneModalState({ open: false })}
        />
      )}

      {pickerState.open && (
        <CatalogPickerModal
          allowedKinds={pickerState.kinds}
          enabledDlcs={state.settings.enabledDlcs}
          nameMode={state.settings.nameMode}
          customCatalog={state.customCatalog}
          zones={activeAstZones}
          defaultZoneId={pickerState.targetZoneId ?? defaultZoneId}
          onAdd={handleAddCatalogItem}
          onClose={() => setPickerState((p) => ({ ...p, open: false, targetZoneId: undefined }))}
        />
      )}

      {customModalOpen && (
        <CustomEntryModal
          onSave={handleSaveCustomCatalog}
          onClose={() => setCustomModalOpen(false)}
        />
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-50 px-3.5 py-2.5 rounded-lg border shadow-xl text-xs font-medium flex items-center gap-2 ${
            toast.tone === 'error'
              ? 'bg-[#2a1215] border-[rgba(239,68,68,0.5)] text-[#fecaca]'
              : 'bg-[#11241b] border-[rgba(34,197,94,0.45)] text-[#bbf7d0]'
          }`}
        >
          {toast.tone === 'error' ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
          {toast.text}
        </div>
      )}
    </div>
  );
}

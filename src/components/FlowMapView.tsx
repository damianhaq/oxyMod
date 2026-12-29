import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Link2,
  Sparkles,
  LayoutGrid,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Edit3,
  Power,
  Trash2,
  SlidersHorizontal,
  RefreshCcw,
  ArrowRight,
  GitFork,
  List,
  BarChart3,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import type {
  CalculationResult,
  ColonyState,
  TimeDisplayUnit,
  WhatIfDelta,
  Zone,
  ZoneConnection,
} from '../types/oni';
import { calculateBalance } from '../engine/calculator';
import {
  computeAutoLayout,
  detectUnlinkedConnections,
  evaluateConnectionsFromResult,
} from '../engine/connections';
import { getResourceDef, ZONE_TAG_META } from '../data/resources';
import { formatHeatPerSec, formatRate, formatWatts } from '../engine/units';
import { ConnectionModal } from './ConnectionModal';

const NODE_WIDTH = 264;
const DEFAULT_NODE_HEIGHT = 176;

interface FlowMapViewProps {
  state: ColonyState;
  result: CalculationResult;
  timeUnit: TimeDisplayUnit;
  onAddZone: () => void;
  onEditZone: (zone: Zone) => void;
  onToggleZone: (zoneId: string) => void;
  onMoveZone: (zoneId: string, x: number, y: number) => void;
  onSetZonePositions: (positions: Record<string, { x: number; y: number }>) => void;
  onAddItemToZone: (zoneId: string) => void;
  onAddConnection: (conn: Omit<ZoneConnection, 'id'>) => void;
  onAddConnectionsBatch: (conns: Array<Omit<ZoneConnection, 'id'>>) => void;
  onUpdateConnection: (
    connectionId: string,
    patch: Partial<Omit<ZoneConnection, 'id' | 'asteroidId'>>
  ) => void;
  onDeleteConnection: (connectionId: string) => void;
  onUpdateWhatIf: (patch: Partial<WhatIfDelta>) => void;
  onResetWhatIf: () => void;
  onSelectResource: (resourceId: string) => void;
}

type SubTab = 'canvas' | 'list' | 'charts';

export function FlowMapView({
  state,
  result,
  timeUnit,
  onAddZone,
  onEditZone,
  onToggleZone,
  onMoveZone,
  onSetZonePositions,
  onAddItemToZone,
  onAddConnection,
  onAddConnectionsBatch,
  onUpdateConnection,
  onDeleteConnection,
  onUpdateWhatIf,
  onResetWhatIf,
}: FlowMapViewProps) {
  const [subTab, setSubTab] = useState<SubTab>('canvas');

  // Aktywna asteroida dla planszy
  const asteroidId =
    state.scope.type === 'colony' ? state.asteroids[0]?.id ?? '' : state.scope.asteroidId;
  const zones = useMemo(
    () => state.zones.filter((z) => z.asteroidId === asteroidId),
    [state.zones, asteroidId]
  );

  // Pełny bilans asteroidy (dla realnych wejść/wyjść i wykrywania brakujących połączeń)
  const astResult = useMemo(
    () => calculateBalance(state, { type: 'asteroid', asteroidId }),
    [state, asteroidId]
  );

  const metrics = useMemo(
    () => evaluateConnectionsFromResult(state, asteroidId, astResult),
    [state, asteroidId, astResult]
  );

  const unlinkedSuggestions = useMemo(
    () => detectUnlinkedConnections(state, asteroidId, astResult),
    [state, asteroidId, astResult]
  );

  // Stan interaktywnej planszy (pan / zoom / drag card / drag wire)
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [nodeHeights, setNodeHeights] = useState<Record<string, number>>({});
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 24, y: 20 });

  const [hoveredZoneId, setHoveredZoneId] = useState<string | null>(null);
  const [hoveredConnId, setHoveredConnId] = useState<string | null>(null);
  const [connectHoverTargetId, setConnectHoverTargetId] = useState<string | null>(null);

  // Przeciąganie karty obszaru
  const [draggingNode, setDraggingNode] = useState<{
    zoneId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    curX: number;
    curY: number;
  } | null>(null);

  // Przeciąganie tła (pan)
  const [panning, setPanning] = useState<{
    startClientX: number;
    startClientY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  // Rysowanie nowej linii połączenia (drag from output port)
  const [draftWire, setDraftWire] = useState<{
    fromZoneId: string;
    curX: number;
    curY: number;
  } | null>(null);

  // Modal połączenia (nowego lub edytowanego)
  const [connModal, setConnModal] = useState<{
    open: boolean;
    editing?: ZoneConnection;
    fromZoneId?: string;
    toZoneId?: string;
  }>({ open: false });

  // Pomiar wysokości kart, aby linie zaczynały się dokładnie w połowie wysokości karty
  useEffect(() => {
    const next: Record<string, number> = {};
    let changed = false;
    for (const z of zones) {
      const el = nodeRefs.current[z.id];
      if (!el) continue;
      const h = el.offsetHeight;
      if (Math.abs((nodeHeights[z.id] ?? 0) - h) > 2) {
        next[z.id] = h;
        changed = true;
      } else {
        next[z.id] = nodeHeights[z.id]!;
      }
    }
    if (changed) setNodeHeights(next);
  }, [zones, astResult, subTab]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pomocnik: współrzędne ekranu -> współrzędne planszy (world px)
  const clientToWorld = (clientX: number, clientY: number) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const getZonePos = (zone: Zone, fallbackIdx = 0) => {
    if (draggingNode && draggingNode.zoneId === zone.id) {
      return { x: draggingNode.curX, y: draggingNode.curY };
    }
    return {
      x: zone.x ?? 50 + (fallbackIdx % 3) * 320,
      y: zone.y ?? 50 + Math.floor(fallbackIdx / 3) * 230,
    };
  };

  const getZoneHeight = (zoneId: string) => nodeHeights[zoneId] ?? DEFAULT_NODE_HEIGHT;

  // Znajdź kartę pod kursorem podczas upuszczania linii
  const findTargetZoneAtPoint = (wx: number, wy: number, excludeId: string): string | null => {
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i]!;
      if (z.id === excludeId) continue;
      const pos = getZonePos(z, i);
      const h = getZoneHeight(z.id);
      if (wx >= pos.x - 28 && wx <= pos.x + NODE_WIDTH + 10 && wy >= pos.y - 12 && wy <= pos.y + h + 12) {
        return z.id;
      }
    }
    return null;
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingNode) {
      const dx = (e.clientX - draggingNode.startClientX) / zoom;
      const dy = (e.clientY - draggingNode.startClientY) / zoom;
      setDraggingNode({
        ...draggingNode,
        curX: Math.max(0, draggingNode.origX + dx),
        curY: Math.max(0, draggingNode.origY + dy),
      });
      return;
    }

    if (panning) {
      setPan({
        x: panning.origPanX + (e.clientX - panning.startClientX),
        y: panning.origPanY + (e.clientY - panning.startClientY),
      });
      return;
    }

    if (draftWire) {
      const pt = clientToWorld(e.clientX, e.clientY);
      setDraftWire({ ...draftWire, curX: pt.x, curY: pt.y });
      setConnectHoverTargetId(findTargetZoneAtPoint(pt.x, pt.y, draftWire.fromZoneId));
    }
  };

  const handleViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingNode) {
      onMoveZone(draggingNode.zoneId, draggingNode.curX, draggingNode.curY);
      setDraggingNode(null);
      return;
    }
    if (panning) {
      setPanning(null);
      return;
    }
    if (draftWire) {
      const pt = clientToWorld(e.clientX, e.clientY);
      const targetId = findTargetZoneAtPoint(pt.x, pt.y, draftWire.fromZoneId);
      const fromId = draftWire.fromZoneId;
      setDraftWire(null);
      setConnectHoverTargetId(null);
      if (targetId && targetId !== fromId) {
        setConnModal({ open: true, fromZoneId: fromId, toZoneId: targetId });
      }
    }
  };

  const handleFitView = () => {
    if (zones.length === 0 || !viewportRef.current) {
      setPan({ x: 24, y: 20 });
      setZoom(1);
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    zones.forEach((z, idx) => {
      const pos = getZonePos(z, idx);
      const h = getZoneHeight(z.id);
      minX = Math.min(minX, pos.x);
      minY = Math.min(minY, pos.y);
      maxX = Math.max(maxX, pos.x + NODE_WIDTH);
      maxY = Math.max(maxY, pos.y + h);
    });
    const vw = viewportRef.current.clientWidth;
    const vh = viewportRef.current.clientHeight;
    const pad = 48;
    const contentW = Math.max(100, maxX - minX + pad * 2);
    const contentH = Math.max(100, maxY - minY + pad * 2);
    const nextZoom = Math.max(0.45, Math.min(1.15, Math.min(vw / contentW, vh / contentH)));
    setZoom(Number(nextZoom.toFixed(2)));
    setPan({
      x: (vw - (maxX - minX) * nextZoom) / 2 - minX * nextZoom,
      y: Math.max(16, (vh - (maxY - minY) * nextZoom) / 2 - minY * nextZoom),
    });
  };

  const handleAutoLayout = () => {
    const positions = computeAutoLayout(
      zones,
      state.connections.filter((c) => c.asteroidId === asteroidId)
    );
    onSetZonePositions(positions);
    window.setTimeout(handleFitView, 60);
  };

  // Zbuduj geometrię wszystkich linii z rozstrzeleniem równoległych kabli
  // oraz automatycznym omijaniem kart pośrednich (korytarze między obszarami).
  const wirePaths = useMemo(() => {
    const pairCounts = new Map<string, number>();
    const pairIndex = new Map<string, number>();
    for (const m of metrics) {
      const key = `${m.fromZone.id}::${m.toZone.id}`;
      pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1);
    }

    const zoneRects = zones.map((z, i) => {
      const pos = getZonePos(z, i);
      const h = getZoneHeight(z.id);
      return { id: z.id, left: pos.x, right: pos.x + NODE_WIDTH, top: pos.y, bottom: pos.y + h, h };
    });

    const isYClear = (y: number, obstacles: typeof zoneRects, padY = 18) =>
      obstacles.every((r) => y < r.top - padY || y > r.bottom + padY);

    const pickClearChannelY = (targetY: number, obstacles: typeof zoneRects, padY = 20): number => {
      if (isYClear(targetY, obstacles, padY)) return targetY;
      const sorted = [...obstacles].sort((a, b) => a.top - b.top);
      const candidates: number[] = [
        sorted[0]!.top - 30,
        Math.max(...obstacles.map((r) => r.bottom)) + 30,
      ];
      for (const r of sorted) {
        candidates.push(r.top - 26, r.bottom + 26);
      }
      for (let i = 0; i < sorted.length - 1; i++) {
        const cur = sorted[i]!;
        const next = sorted[i + 1]!;
        if (next.top - cur.bottom >= 34) {
          candidates.push((cur.bottom + next.top) / 2);
        }
      }
      const clear = candidates.filter((y) => isYClear(y, obstacles, padY - 2));
      const pool = clear.length > 0 ? clear : candidates;
      pool.sort((a, b) => Math.abs(a - targetY) - Math.abs(b - targetY));
      return pool[0]!;
    };

    const usedPills: Array<{ x: number; y: number }> = [];

    return metrics.map((m) => {
      const fromIdx = zones.findIndex((z) => z.id === m.fromZone.id);
      const toIdx = zones.findIndex((z) => z.id === m.toZone.id);
      const p1 = getZonePos(m.fromZone, fromIdx);
      const p2 = getZonePos(m.toZone, toIdx);
      const h1 = getZoneHeight(m.fromZone.id);
      const h2 = getZoneHeight(m.toZone.id);

      const key = `${m.fromZone.id}::${m.toZone.id}`;
      const total = pairCounts.get(key) ?? 1;
      const idx = pairIndex.get(key) ?? 0;
      pairIndex.set(key, idx + 1);
      const fanOffset = (idx - (total - 1) / 2) * 28;

      const x1 = p1.x + NODE_WIDTH;
      const y1 = p1.y + h1 / 2 + fanOffset * 0.45;
      const x2 = p2.x;
      const y2 = p2.y + h2 / 2 + fanOffset * 0.45;

      let d: string;
      let midX: number;
      let midY: number;

      if (x2 >= x1 + 40) {
        const spanObstacles = zoneRects.filter(
          (r) =>
            r.id !== m.fromZone.id &&
            r.id !== m.toZone.id &&
            r.right >= x1 + 12 &&
            r.left <= x2 - 12
        );
        const hitObstacles = spanObstacles.filter((r) => {
          const cx = (r.left + r.right) / 2;
          const t = Math.max(0, Math.min(1, (cx - x1) / Math.max(1, x2 - x1)));
          const lineY = y1 + (y2 - y1) * t;
          return lineY >= r.top - 20 && lineY <= r.bottom + 20;
        });

        if (hitObstacles.length > 0) {
          const viaX =
            hitObstacles.reduce((acc, r) => acc + (r.left + r.right) / 2, 0) / hitObstacles.length;
          let channelY = pickClearChannelY((y1 + y2) / 2 + fanOffset * 0.55, spanObstacles, 20);
          // Lekkie odsunięcie, gdyby etykieta zbiegała się z inną etykietą w tym samym korytarzu
          for (const prev of usedPills) {
            if (Math.abs(prev.x - viaX) < 110 && Math.abs(prev.y - channelY) < 28) {
              const shifted = channelY + 28;
              channelY = isYClear(shifted, spanObstacles, 16) ? shifted : channelY - 28;
            }
          }
          const cp1 = Math.max(50, Math.min(180, (viaX - x1) * 0.55));
          const cp2 = Math.max(50, Math.min(180, (x2 - viaX) * 0.55));
          d = `M ${x1} ${y1} C ${x1 + cp1} ${y1}, ${viaX - cp1 * 0.6} ${channelY}, ${viaX} ${channelY} C ${viaX + cp2 * 0.6} ${channelY}, ${x2 - cp2} ${y2}, ${x2} ${y2}`;
          midX = viaX;
          midY = channelY;
        } else {
          const dx = Math.max(70, Math.min(200, (x2 - x1) * 0.5));
          d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
          midX = (x1 + x2) / 2;
          midY = (y1 + y2) / 2 + fanOffset * 0.55;
        }
      } else {
        // Pętla powrotna (np. Mieszkalny -> pH2O -> Oczyszczalnia po lewej)
        const baseLoopY = Math.max(p1.y + h1, p2.y + h2) + 52 + idx * 24;
        const loopObstacles = zoneRects.filter(
          (r) =>
            r.id !== m.fromZone.id &&
            r.id !== m.toZone.id &&
            r.right >= Math.min(x1, x2) &&
            r.left <= Math.max(x1, x2)
        );
        const loopY = pickClearChannelY(baseLoopY, loopObstacles, 22);
        d = `M ${x1} ${y1} C ${x1 + 90} ${y1}, ${x1 + 90} ${loopY}, ${(x1 + x2) / 2} ${loopY} C ${x2 - 90} ${loopY}, ${x2 - 90} ${y2}, ${x2} ${y2}`;
        midX = (x1 + x2) / 2;
        midY = loopY;
      }

      usedPills.push({ x: midX, y: midY });
      return { metric: m, d, midX, midY, x1, y1, x2, y2 };
    });
  }, [metrics, zones, draggingNode, nodeHeights]); // eslint-disable-line react-hooks/exhaustive-deps

  const truncate = (text: string, max: number) =>
    text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

  const powerChartData = useMemo(() => {
    const p = result.resources['power'];
    if (!p) return [];
    return [
      ...p.producers.map((c) => ({ name: truncate(c.namePl, 26), value: Math.round(c.ratePerSec), type: 'gen' })),
      ...p.consumers.map((c) => ({ name: truncate(c.namePl, 26), value: -Math.round(c.ratePerSec), type: 'load' })),
    ].slice(0, 12);
  }, [result.resources]);

  const heatChartData = useMemo(() => {
    const h = result.resources['heat'];
    if (!h) return [];
    return [
      ...h.producers.map((c) => ({ name: truncate(c.namePl, 26), value: Number((c.ratePerSec / 1000).toFixed(1)), type: 'heat' })),
      ...h.consumers.map((c) => ({ name: truncate(c.namePl, 26), value: -Number((c.ratePerSec / 1000).toFixed(1)), type: 'cool' })),
    ].slice(0, 10);
  }, [result.resources]);

  const activeAstName = state.asteroids.find((a) => a.id === asteroidId)?.name ?? 'Asteroida';

  return (
    <div className="space-y-3.5">
      {/* Nagłówek + przełącznik podwidoków */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-[var(--text)]">
            Przepływy i plansza obszarów · {activeAstName}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Twórz obszary, przeciągaj je na planszy i łącz liniami od prawej kropki (wyjście) do lewej (wejście).
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-accent)] p-0.5 text-xs">
          <button
            type="button"
            id="flows-tab-canvas"
            onClick={() => setSubTab('canvas')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium cursor-pointer ${
              subTab === 'canvas' ? 'bg-[var(--cyan-soft)] text-[#e0f2fe]' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            <GitFork size={13} />
            Plansza
          </button>
          <button
            type="button"
            id="flows-tab-list"
            onClick={() => setSubTab('list')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium cursor-pointer ${
              subTab === 'list' ? 'bg-[var(--cyan-soft)] text-[#e0f2fe]' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            <List size={13} />
            Połączenia ({metrics.length})
          </button>
          <button
            type="button"
            id="flows-tab-charts"
            onClick={() => setSubTab('charts')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium cursor-pointer ${
              subTab === 'charts' ? 'bg-[var(--cyan-soft)] text-[#e0f2fe]' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            <BarChart3 size={13} />
            Wykresy i „Co jeśli?”
          </button>
        </div>
      </div>

      {/* === SUBTAB 1: INTERAKTYWNA PLANSZA OBSZARÓW === */}
      {subTab === 'canvas' && (
        <div className="hud-panel overflow-hidden flex flex-col">
          {/* Pasek narzędzi planszy */}
          <div className="p-2.5 px-3 border-b border-[var(--border)] bg-[var(--bg-accent)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                id="canvas-btn-add-zone"
                className="hud-btn hud-btn-primary !py-1.5"
                onClick={onAddZone}
              >
                <Plus size={14} />
                Nowy obszar
              </button>

              <button
                type="button"
                id="canvas-btn-connect"
                disabled={zones.length < 2}
                className="hud-btn !py-1.5"
                onClick={() => setConnModal({ open: true })}
              >
                <Link2 size={14} />
                Połącz obszary
              </button>

              {unlinkedSuggestions.length > 0 && (
                <button
                  type="button"
                  id="canvas-btn-autodetect"
                  className="hud-btn !py-1.5 !border-[rgba(245,158,11,0.45)] !bg-[var(--amber-soft)] !text-[#fde68a]"
                  onClick={() => onAddConnectionsBatch(unlinkedSuggestions)}
                  title="Automatycznie narysuje linie dla zasobów, które jeden obszar produkuje, a drugi zużywa"
                >
                  <Sparkles size={13} />
                  Połącz wykryte ({unlinkedSuggestions.length})
                </button>
              )}

              {zones.length >= 2 && (
                <button
                  type="button"
                  className="hud-btn !py-1.5"
                  onClick={handleAutoLayout}
                  title="Rozmieszcza obszary od lewej do prawej w kolejności przepływu"
                >
                  <LayoutGrid size={13} />
                  Ułóż
                </button>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                className="hud-btn !p-1.5"
                onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
                title="Oddal"
              >
                <ZoomOut size={13} />
              </button>
              <span className="text-[11px] font-mono-num text-[var(--text-muted)] w-11 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                className="hud-btn !p-1.5"
                onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
                title="Przybliż"
              >
                <ZoomIn size={13} />
              </button>
              <button
                type="button"
                className="hud-btn !p-1.5 ml-1"
                onClick={handleFitView}
                title="Dopasuj widok"
              >
                <Maximize2 size={13} />
              </button>
            </div>
          </div>

          {/* Obszar roboczy Blueprint Canvas */}
          <div
            ref={viewportRef}
            onPointerMove={handleViewportPointerMove}
            onPointerUp={handleViewportPointerUp}
            onPointerLeave={handleViewportPointerUp}
            onPointerDown={(e) => {
              if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.canvasBg === 'true') {
                setPanning({
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  origPanX: pan.x,
                  origPanY: pan.y,
                });
              }
            }}
            className="relative h-[620px] min-h-[460px] overflow-hidden select-none touch-none"
            style={{
              backgroundColor: '#0b1118',
              backgroundImage: 'radial-gradient(circle, #1e2d3d 1px, transparent 1px)',
              backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
              backgroundPosition: `${pan.x}px ${pan.y}px`,
              cursor: panning ? 'grabbing' : draftWire ? 'crosshair' : 'grab',
            }}
          >
            {zones.length === 0 ? (
              <div
                data-canvas-bg="true"
                className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center pointer-events-auto"
              >
                <div className="w-12 h-12 rounded-2xl bg-[var(--cyan-soft)] border border-[rgba(56,189,248,0.35)] flex items-center justify-center mb-3">
                  <GitFork size={22} className="text-[var(--cyan)]" />
                </div>
                <h2 className="text-base font-bold text-[var(--text)]">
                  Pusta plansza przepływów
                </h2>
                <p className="text-xs text-[var(--text-muted)] max-w-sm mt-1 leading-relaxed">
                  Dodaj pierwszy obszar (np. „Farma #1”, „Kuchnia”, „SPOM”), a potem przeciągnij linię z prawej kropki wyjściowej jednego obszaru do lewej kropki kolejnego.
                </p>
                <button
                  type="button"
                  id="canvas-empty-add-zone"
                  className="hud-btn hud-btn-primary mt-4 !py-2 !px-4"
                  onClick={onAddZone}
                >
                  <Plus size={15} />
                  Utwórz pierwszy obszar
                </button>
              </div>
            ) : (
              <div
                data-canvas-bg="true"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: '0 0',
                  width: 3000,
                  height: 2000,
                }}
              >
                {/* Warstwa SVG z liniami połączeń */}
                <svg
                  data-canvas-bg="true"
                  width="3000"
                  height="2000"
                  className="absolute inset-0 overflow-visible"
                  style={{ pointerEvents: 'none' }}
                >
                  <defs>
                    <marker
                      id="arrow-active"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="context-stroke" />
                    </marker>
                  </defs>

                  {wirePaths.map(({ metric, d }) => {
                    const c = metric.connection;
                    const def = getResourceDef(c.resourceId);
                    const isFocused =
                      hoveredConnId === c.id ||
                      hoveredZoneId === metric.fromZone.id ||
                      hoveredZoneId === metric.toZone.id;
                    const dimmed = (hoveredZoneId || hoveredConnId) && !isFocused;
                    const strokeColor =
                      metric.status === 'missing_source'
                        ? '#ef4444'
                        : metric.status === 'partial'
                          ? '#f59e0b'
                          : metric.status === 'planned'
                            ? '#64748b'
                            : def.color;
                    const isDashed = metric.status !== 'ok';

                    return (
                      <g
                        key={c.id}
                        style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                        onMouseEnter={() => setHoveredConnId(c.id)}
                        onMouseLeave={() => setHoveredConnId(null)}
                        onClick={(e) => {
                          e.stopPropagation();
                          setConnModal({ open: true, editing: c });
                        }}
                      >
                        {/* Niewidoczny szeroki pasek do łatwego klikania linii */}
                        <path d={d} fill="none" stroke="transparent" strokeWidth="18" />
                        <path
                          d={d}
                          fill="none"
                          stroke={strokeColor}
                          strokeWidth={isFocused ? 3.2 : 2.3}
                          strokeDasharray={isDashed ? '7 5' : undefined}
                          strokeOpacity={dimmed ? 0.16 : isFocused ? 1 : 0.78}
                          markerEnd="url(#arrow-active)"
                          style={{ transition: 'stroke-opacity 140ms ease, stroke-width 140ms ease' }}
                        />
                      </g>
                    );
                  })}

                  {/* Tymczasowa linia podczas przeciągania z portu */}
                  {draftWire && (() => {
                    const fromZone = zones.find((z) => z.id === draftWire.fromZoneId);
                    if (!fromZone) return null;
                    const fromIdx = zones.findIndex((z) => z.id === fromZone.id);
                    const pos = getZonePos(fromZone, fromIdx);
                    const h = getZoneHeight(fromZone.id);
                    const x1 = pos.x + NODE_WIDTH;
                    const y1 = pos.y + h / 2;
                    const dx = Math.max(60, Math.abs(draftWire.curX - x1) * 0.45);
                    return (
                      <path
                        d={`M ${x1} ${y1} C ${x1 + dx} ${y1}, ${draftWire.curX - dx} ${draftWire.curY}, ${draftWire.curX} ${draftWire.curY}`}
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth="2.5"
                        strokeDasharray="6 5"
                      />
                    );
                  })()}
                </svg>

                {/* Etykiety na środku każdej linii (klikalne!) */}
                {wirePaths.map(({ metric, midX, midY }) => {
                  const c = metric.connection;
                  const def = getResourceDef(c.resourceId);
                  const isFocused =
                    hoveredConnId === c.id ||
                    hoveredZoneId === metric.fromZone.id ||
                    hoveredZoneId === metric.toZone.id;
                  const dimmed = (hoveredZoneId || hoveredConnId) && !isFocused;
                  const rateLabel =
                    metric.status === 'planned'
                      ? 'plan'
                      : c.resourceId === 'power'
                        ? formatWatts(metric.flowPerSec)
                        : formatRate(metric.flowPerSec, def.unit, timeUnit, { compact: true }).fullText;

                  const borderColor =
                    metric.status === 'missing_source'
                      ? '#ef4444'
                      : metric.status === 'partial'
                        ? '#f59e0b'
                        : metric.status === 'planned'
                          ? '#475569'
                          : def.color;

                  return (
                    <button
                      key={`lbl-${c.id}`}
                      type="button"
                      onMouseEnter={() => setHoveredConnId(c.id)}
                      onMouseLeave={() => setHoveredConnId(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setConnModal({ open: true, editing: c });
                      }}
                      style={{
                        position: 'absolute',
                        left: midX,
                        top: midY,
                        transform: 'translate(-50%, -50%)',
                        borderColor,
                        opacity: dimmed ? 0.22 : 1,
                        zIndex: isFocused ? 40 : 28,
                      }}
                      className="px-2 py-0.5 rounded-full bg-[#0f1722] border text-[10.5px] font-mono-num whitespace-nowrap shadow-md cursor-pointer hover:scale-105 transition-transform flex items-center gap-1"
                      title={`${metric.fromZone.name} → ${metric.toZone.name} (${def.namePl}). Kliknij, aby edytować lub usunąć.`}
                    >
                      <span className="font-sans font-semibold" style={{ color: borderColor }}>
                        {def.symbol}
                      </span>
                      <span className="text-[var(--text)]">{rateLabel}</span>
                      {metric.status === 'partial' && <span className="text-[#fcd34d]">!</span>}
                      {metric.status === 'missing_source' && <span className="text-[#fca5a5]">?</span>}
                    </button>
                  );
                })}

                {/* Karty obszarów (przeciągalne węzły z portami) */}
                {zones.map((zone, idx) => {
                  const pos = getZonePos(zone, idx);
                  const sum = astResult.zoneSummaries[zone.id];
                  const inputs = sum
                    ? Object.entries(sum.consumedByResource).filter(([rId, v]) => v > 1e-6 && rId !== 'heat')
                    : [];
                  const outputs = sum
                    ? Object.entries(sum.producedByResource).filter(([rId, v]) => v > 1e-6 && rId !== 'heat')
                    : [];
                  const isConnectTarget = connectHoverTargetId === zone.id;
                  const isConnectedToHovered =
                    hoveredZoneId === zone.id ||
                    metrics.some(
                      (m) =>
                        (m.fromZone.id === hoveredZoneId && m.toZone.id === zone.id) ||
                        (m.toZone.id === hoveredZoneId && m.fromZone.id === zone.id) ||
                        (hoveredConnId === m.connection.id &&
                          (m.fromZone.id === zone.id || m.toZone.id === zone.id))
                    );
                  const dimmed = (hoveredZoneId || hoveredConnId) && !isConnectedToHovered;

                  return (
                    <div
                      key={zone.id}
                      ref={(el) => {
                        nodeRefs.current[zone.id] = el;
                      }}
                      data-zone-node={zone.id}
                      onMouseEnter={() => setHoveredZoneId(zone.id)}
                      onMouseLeave={() => setHoveredZoneId(null)}
                      style={{
                        position: 'absolute',
                        left: pos.x,
                        top: pos.y,
                        width: NODE_WIDTH,
                        opacity: !zone.enabled ? 0.5 : dimmed ? 0.45 : 1,
                        zIndex: draggingNode?.zoneId === zone.id ? 30 : 20,
                        borderColor: isConnectTarget ? '#38bdf8' : undefined,
                      }}
                      className={`rounded-xl border bg-[var(--surface)] shadow-xl transition-opacity ${
                        isConnectTarget
                          ? 'ring-2 ring-[var(--cyan)] border-[var(--cyan)]'
                          : 'border-[var(--border-strong)]'
                      }`}
                    >
                      {/* Kolorowy pasek na górze */}
                      <div
                        className="h-1.5 rounded-t-[11px]"
                        style={{ background: zone.color }}
                      />

                      {/* Uchwyt przeciągania (nagłówek karty) */}
                      <div
                        onPointerDown={(e) => {
                          if ((e.target as HTMLElement).closest('button')) return;
                          e.stopPropagation();
                          setDraggingNode({
                            zoneId: zone.id,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            origX: pos.x,
                            origY: pos.y,
                            curX: pos.x,
                            curY: pos.y,
                          });
                        }}
                        className="px-3 pt-2.5 pb-2 border-b border-[var(--border)] flex items-start justify-between gap-1.5 cursor-grab active:cursor-grabbing"
                      >
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-bold text-[var(--text)] leading-tight truncate">
                            {zone.name}
                          </div>
                          <div className="text-[10px] text-[var(--text-dim)] mt-0.5 flex items-center gap-1">
                            <span>{ZONE_TAG_META[zone.tag].labelPl}</span>
                            <span>·</span>
                            <span className="font-mono-num">{sum?.entryCount ?? 0} poz.</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onAddItemToZone(zone.id)}
                            className="p-1 rounded hover:bg-[var(--surface-hover)] text-[var(--cyan)] cursor-pointer"
                            title="Dodaj budynek / roślinę / zwierzę do tego obszaru"
                          >
                            <Plus size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditZone(zone)}
                            className="p-1 rounded hover:bg-[var(--surface-hover)] text-[var(--text-muted)] cursor-pointer"
                            title="Edytuj obszar"
                          >
                            <Edit3 size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleZone(zone.id)}
                            className={`p-1 rounded hover:bg-[var(--surface-hover)] cursor-pointer ${
                              zone.enabled ? 'text-[#86efac]' : 'text-[var(--amber)]'
                            }`}
                            title={zone.enabled ? 'Wyłącz obszar' : 'Włącz obszar'}
                          >
                            <Power size={12} />
                          </button>
                        </div>
                      </div>

                      {/* Treść karty: krótkie wejścia / wyjścia */}
                      <div className="px-3 py-2.5 space-y-1.5 text-[11px]">
                        {inputs.length === 0 && outputs.length === 0 ? (
                          <div className="text-[10.5px] text-[var(--text-dim)] italic py-1.5">
                            Pusty obszar — kliknij <strong className="text-[var(--cyan)]">+</strong>, aby dodać budynki lub przeciągnij linię.
                          </div>
                        ) : (
                          <>
                            {inputs.slice(0, 3).map(([rId, val]) => {
                              const def = getResourceDef(rId);
                              return (
                                <div key={`i-${rId}`} className="flex items-center justify-between gap-2">
                                  <span className="text-[var(--text-muted)] truncate">← {def.namePl}</span>
                                  <span className="font-mono-num text-[#fca5a5] shrink-0">
                                    -{rId === 'power'
                                      ? formatWatts(val)
                                      : formatRate(val, def.unit, timeUnit, { compact: true }).fullText}
                                  </span>
                                </div>
                              );
                            })}
                            {outputs.slice(0, 3).map(([rId, val]) => {
                              const def = getResourceDef(rId);
                              return (
                                <div key={`o-${rId}`} className="flex items-center justify-between gap-2">
                                  <span className="text-[var(--text-muted)] truncate">→ {def.namePl}</span>
                                  <span className="font-mono-num text-[#86efac] shrink-0">
                                    +{rId === 'power'
                                      ? formatWatts(val)
                                      : formatRate(val, def.unit, timeUnit, { compact: true }).fullText}
                                  </span>
                                </div>
                              );
                            })}
                            {(inputs.length > 3 || outputs.length > 3) && (
                              <div className="text-[10px] text-[var(--text-dim)]">
                                +{Math.max(0, inputs.length - 3) + Math.max(0, outputs.length - 3)} więcej pozycji
                              </div>
                            )}
                          </>
                        )}
                      </div>

                      {/* Lewy port wejściowy (upuszczenie linii) */}
                      <div
                        data-port-in={zone.id}
                        title="Port wejściowy — upuść tu linię z innego obszaru"
                        className={`absolute -left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-transform ${
                          isConnectTarget
                            ? 'bg-[var(--cyan)] border-white scale-125'
                            : draftWire && draftWire.fromZoneId !== zone.id
                              ? 'bg-[#102030] border-[var(--cyan)] scale-110'
                              : 'bg-[#0f1722] border-[#475569]'
                        }`}
                      >
                        <div className="w-1.5 h-1.5 rounded-full bg-[#94a3b8]" />
                      </div>

                      {/* Prawy port wyjściowy (przeciągnij, aby narysować linię!) */}
                      <button
                        type="button"
                        data-port-out={zone.id}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const pt = clientToWorld(e.clientX, e.clientY);
                          setDraftWire({ fromZoneId: zone.id, curX: pt.x, curY: pt.y });
                        }}
                        title="Przeciągnij stąd do innego obszaru, aby połączyć linią"
                        className="absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-[var(--cyan)] bg-[#0c1a27] hover:scale-125 hover:bg-[var(--cyan)] transition-transform cursor-crosshair flex items-center justify-center group"
                      >
                        <div className="w-1.5 h-1.5 rounded-full bg-[var(--cyan)] group-hover:bg-[#06111a]" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

          </div>

          {/* Czysta stopka legendy pod planszą (nigdy nie zasłania kart!) */}
          {zones.length > 0 && (
            <div className="px-3 py-2 border-t border-[var(--border)] bg-[var(--bg-accent)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-dim)]">
              <span>
                Przeciągnij nagłówek = przenieś · Przeciągnij z <strong className="text-[var(--cyan)]">●</strong> do <strong className="text-[var(--text-muted)]">○</strong> = połącz · Kliknij linię = edytuj
              </span>
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5"><span className="w-3.5 h-0.5 bg-[var(--cyan)] inline-block rounded" /> pokryte</span>
                <span className="flex items-center gap-1.5"><span className="w-3.5 h-0.5 border-t-2 border-dashed border-[var(--amber)] inline-block" /> częściowe</span>
                <span className="flex items-center gap-1.5"><span className="w-3.5 h-0.5 border-t-2 border-dashed border-[#64748b] inline-block" /> plan</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* === SUBTAB 2: LISTA POŁĄCZEŃ === */}
      {subTab === 'list' && (
        <section className="hud-panel p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--text)]">
              Połączenia między obszarami ({metrics.length})
            </h2>
            <button
              type="button"
              disabled={zones.length < 2}
              className="hud-btn hud-btn-primary !py-1.5"
              onClick={() => setConnModal({ open: true })}
            >
              <Plus size={14} /> Nowe połączenie
            </button>
          </div>

          {metrics.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">
              Brak zdefiniowanych połączeń. Utwórz co najmniej dwa obszary i połącz je na planszy lub przyciskiem powyżej.
            </div>
          ) : (
            <div className="space-y-2">
              {metrics.map((m) => {
                const def = getResourceDef(m.connection.resourceId);
                const rateText =
                  m.status === 'planned'
                    ? 'planowane'
                    : m.connection.resourceId === 'power'
                      ? formatWatts(m.flowPerSec)
                      : formatRate(m.flowPerSec, def.unit, timeUnit).fullText;
                return (
                  <div
                    key={m.connection.id}
                    className="p-3 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      <span className="w-2 h-2 rounded-full" style={{ background: m.fromZone.color }} />
                      <span className="font-semibold text-[var(--text)]">{m.fromZone.name}</span>
                      <ArrowRight size={13} className="text-[var(--cyan)]" />
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-medium border"
                        style={{
                          borderColor: `${def.color}66`,
                          background: `${def.color}18`,
                          color: def.color,
                        }}
                      >
                        {def.namePl}
                      </span>
                      <ArrowRight size={13} className="text-[var(--cyan)]" />
                      <span className="w-2 h-2 rounded-full" style={{ background: m.toZone.color }} />
                      <span className="font-semibold text-[var(--text)]">{m.toZone.name}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-[var(--text)]">{rateText}</span>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                          m.status === 'ok'
                            ? 'bg-[var(--green-soft)] text-[#86efac]'
                            : m.status === 'partial'
                              ? 'bg-[var(--amber-soft)] text-[#fde68a]'
                              : m.status === 'missing_source'
                                ? 'bg-[var(--red-soft)] text-[#fca5a5]'
                                : 'bg-[var(--surface-hover)] text-[var(--text-muted)]'
                        }`}
                      >
                        {m.status === 'ok' && 'Pokryte'}
                        {m.status === 'partial' && 'Częściowe'}
                        {m.status === 'missing_source' && 'Brak źródła'}
                        {m.status === 'planned' && 'Plan'}
                      </span>
                      <button
                        type="button"
                        className="hud-btn !p-1.5"
                        onClick={() => setConnModal({ open: true, editing: m.connection })}
                        title="Edytuj"
                      >
                        <Edit3 size={12} />
                      </button>
                      <button
                        type="button"
                        className="hud-btn !p-1.5 hover:!text-[#fca5a5]"
                        onClick={() => onDeleteConnection(m.connection.id)}
                        title="Usuń"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* === SUBTAB 3: WYKRESY I SYMULATOR === */}
      {subTab === 'charts' && (
        <div className="space-y-4">
          <section className="hud-panel p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal size={15} className="text-[var(--cyan)]" />
                <h3 className="text-sm font-bold text-[var(--text)]">Symulator „Co jeśli?”</h3>
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer ml-2">
                  <input
                    type="checkbox"
                    checked={state.whatIf.enabled}
                    onChange={(e) => onUpdateWhatIf({ enabled: e.target.checked })}
                    className="accent-[#38bdf8] w-4 h-4"
                  />
                  <span className="text-[var(--text-muted)]">
                    {state.whatIf.enabled ? 'Aktywna symulacja' : 'Wyłączony'}
                  </span>
                </label>
              </div>
              {state.whatIf.enabled && (
                <button type="button" className="hud-btn !py-1" onClick={onResetWhatIf}>
                  <RefreshCcw size={12} />
                  Resetuj
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)]">
                <div className="flex justify-between mb-1.5">
                  <span className="text-[var(--text-muted)]">+ Dodatkowi Duplikanci</span>
                  <span className="font-mono-num font-semibold">{state.whatIf.extraStandardDupes}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={1}
                  value={state.whatIf.extraStandardDupes}
                  onChange={(e) =>
                    onUpdateWhatIf({ enabled: true, extraStandardDupes: Number(e.target.value) })
                  }
                  className="hud-range w-full"
                />
              </div>

              <div className="p-3 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)]">
                <div className="flex justify-between mb-1.5">
                  <span className="text-[var(--text-muted)]">+ Dodatkowi Bionicy</span>
                  <span className="font-mono-num font-semibold">{state.whatIf.extraBionicDupes}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={6}
                  step={1}
                  value={state.whatIf.extraBionicDupes}
                  onChange={(e) =>
                    onUpdateWhatIf({ enabled: true, extraBionicDupes: Number(e.target.value) })
                  }
                  className="hud-range w-full"
                />
              </div>

              <div className="p-3 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)]">
                <div className="flex justify-between mb-1.5">
                  <span className="text-[var(--text-muted)]">Mnożnik generatorów</span>
                  <span className="font-mono-num font-semibold">
                    {Math.round(state.whatIf.generatorUptimeMultiplier * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2}
                  step={0.1}
                  value={state.whatIf.generatorUptimeMultiplier}
                  onChange={(e) =>
                    onUpdateWhatIf({ enabled: true, generatorUptimeMultiplier: Number(e.target.value) })
                  }
                  className="hud-range w-full"
                />
              </div>

              <div className="p-3 rounded-lg bg-[var(--bg-accent)] border border-[var(--border)]">
                <div className="flex justify-between mb-1.5">
                  <span className="text-[var(--text-muted)]">Skala farm</span>
                  <span className="font-mono-num font-semibold">
                    {Math.round(state.whatIf.farmCountMultiplier * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.5}
                  step={0.1}
                  value={state.whatIf.farmCountMultiplier}
                  onChange={(e) =>
                    onUpdateWhatIf({ enabled: true, farmCountMultiplier: Number(e.target.value) })
                  }
                  className="hud-range w-full"
                />
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <section className="hud-panel p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-[var(--text)]">Bilans energetyczny (W)</h3>
                <span className="font-mono-num text-xs text-[var(--amber)]">
                  Netto: {formatWatts(result.resources['power']?.netPerSec ?? 0, true)}
                </span>
              </div>
              {powerChartData.length === 0 ? (
                <div className="text-xs text-[var(--text-dim)] italic py-8 text-center">Brak urządzeń elektrycznych</div>
              ) : (
                <div style={{ height: Math.max(260, powerChartData.length * 29) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={powerChartData} layout="vertical" margin={{ left: 6, right: 16 }}>
                      <XAxis type="number" stroke="#66798e" fontSize={11} />
                      <YAxis type="category" dataKey="name" stroke="#8ea1b5" fontSize={10.5} width={168} interval={0} />
                      <Tooltip
                        contentStyle={{ background: '#141d27', border: '1px solid #33465a', borderRadius: 8, fontSize: 12 }}
                      />
                      <Bar dataKey="value" radius={[3, 3, 3, 3]}>
                        {powerChartData.map((d, i) => (
                          <Cell key={i} fill={d.type === 'gen' ? '#22c55e' : '#f59e0b'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="hud-panel p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-[var(--text)]">Bilans ciepła (kDTU/s)</h3>
                <span className="font-mono-num text-xs text-[var(--coral)]">
                  Netto: {formatHeatPerSec(result.resources['heat']?.netPerSec ?? 0, true)}
                </span>
              </div>
              {heatChartData.length === 0 ? (
                <div className="text-xs text-[var(--text-dim)] italic py-8 text-center">Brak źródeł ciepła</div>
              ) : (
                <div style={{ height: Math.max(260, heatChartData.length * 29) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={heatChartData} layout="vertical" margin={{ left: 6, right: 16 }}>
                      <XAxis type="number" stroke="#66798e" fontSize={11} />
                      <YAxis type="category" dataKey="name" stroke="#8ea1b5" fontSize={10.5} width={168} interval={0} />
                      <Tooltip
                        contentStyle={{ background: '#141d27', border: '1px solid #33465a', borderRadius: 8, fontSize: 12 }}
                      />
                      <Bar dataKey="value" radius={[3, 3, 3, 3]}>
                        {heatChartData.map((d, i) => (
                          <Cell key={i} fill={d.type === 'heat' ? '#fb7185' : '#38bdf8'} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Modal tworzenia / edycji linii połączenia */}
      {connModal.open && (
        <ConnectionModal
          zones={zones}
          astResult={astResult}
          timeUnit={timeUnit}
          initial={connModal.editing}
          presetFromId={connModal.fromZoneId}
          presetToId={connModal.toZoneId}
          onSave={(data) => {
            if (connModal.editing) {
              onUpdateConnection(connModal.editing.id, data);
            } else {
              onAddConnection({ asteroidId, ...data });
            }
          }}
          onDelete={
            connModal.editing
              ? () => onDeleteConnection(connModal.editing!.id)
              : undefined
          }
          onClose={() => setConnModal({ open: false })}
        />
      )}
    </div>
  );
}

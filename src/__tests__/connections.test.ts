import { describe, expect, it } from 'vitest';
import { createEmptyColonyState } from '../data/presets';
import { colonyReducer } from '../state/colonyReducer';
import {
  computeAutoLayout,
  detectUnlinkedConnections,
  evaluateZoneConnections,
} from '../engine/connections';
import { calculateBalance } from '../engine/calculator';

describe('Połączenia obszarów (node graph canvas)', () => {
  it('pozwala tworzyć puste obszary, łączyć je linią i usuwać kaskadowo przy usunięciu strefy', () => {
    let state = createEmptyColonyState();
    state = colonyReducer(state, {
      type: 'ADD_ZONE',
      zone: { asteroidId: 'ast_main', name: 'Farma #1', tag: 'farms', color: '#22c55e', enabled: true },
    });
    state = colonyReducer(state, {
      type: 'ADD_ZONE',
      zone: { asteroidId: 'ast_main', name: 'Kuchnia', tag: 'kitchen', color: '#10b981', enabled: true },
    });

    const [farm, kitchen] = state.zones;
    state = colonyReducer(state, {
      type: 'ADD_CONNECTION',
      connection: {
        asteroidId: 'ast_main',
        fromZoneId: farm!.id,
        toZoneId: kitchen!.id,
        resourceId: 'bristle_berry_raw',
      },
    });
    expect(state.connections).toHaveLength(1);

    // Dwie puste strefy -> status 'planned'
    const metrics = evaluateZoneConnections(state, 'ast_main');
    expect(metrics[0]?.status).toBe('planned');

    // Przenoszenie węzła na planszy
    state = colonyReducer(state, { type: 'MOVE_ZONE', zoneId: farm!.id, x: 250, y: 140 });
    expect(state.zones[0]?.x).toBe(250);
    expect(state.zones[0]?.y).toBe(140);

    // Usunięcie strefy usuwa powiązane połączenie
    state = colonyReducer(state, { type: 'DELETE_ZONE', zoneId: farm!.id });
    expect(state.connections).toHaveLength(0);
  });

  it('wylicza realny przepływ i wykrywa niepodłączone przepływy między obszarami', () => {
    let state = createEmptyColonyState();
    state = colonyReducer(state, {
      type: 'ADD_ZONE',
      zone: { asteroidId: 'ast_main', name: 'Ranczo', tag: 'ranches', color: '#f59e0b', enabled: true },
    });
    state = colonyReducer(state, {
      type: 'ADD_ZONE',
      zone: { asteroidId: 'ast_main', name: 'Elektrownia', tag: 'power', color: '#eab308', enabled: true },
    });
    const [ranch, power] = state.zones;
    state = colonyReducer(state, {
      type: 'ADD_ENTRY',
      entry: {
        asteroidId: 'ast_main',
        zoneId: ranch!.id,
        catalogId: 'stone_hatch',
        kind: 'critter',
        count: 8,
        uptimePct: 100,
        enabled: true,
        tamed: true,
      },
    });
    state = colonyReducer(state, {
      type: 'ADD_ENTRY',
      entry: {
        asteroidId: 'ast_main',
        zoneId: power!.id,
        catalogId: 'coal_generator',
        kind: 'building',
        count: 1,
        uptimePct: 50,
        enabled: true,
      },
    });

    const astRes = calculateBalance(state, { type: 'asteroid', asteroidId: 'ast_main' });
    const detected = detectUnlinkedConnections(state, 'ast_main', astRes);
    expect(detected.some((c) => c.resourceId === 'coal' && c.fromZoneId === ranch!.id && c.toZoneId === power!.id)).toBe(true);

    // Po połączeniu: Ranczo daje 560 kg węgla/cykl, generator spala 300 kg/cykl -> status 'ok', flow = 300 kg/cykl
    state = colonyReducer(state, { type: 'ADD_CONNECTIONS_BATCH', connections: detected });
    const coalMetric = evaluateZoneConnections(state, 'ast_main').find(
      (m) => m.connection.resourceId === 'coal'
    );
    expect(coalMetric?.status).toBe('ok');
    expect(coalMetric!.flowPerSec * 600).toBeCloseTo(300_000, 1);

    // Auto-layout układa źródło na lewo od celu
    const layout = computeAutoLayout(state.zones, state.connections);
    expect(layout[ranch!.id]!.x).toBeLessThan(layout[power!.id]!.x);
  });
});

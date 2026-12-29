import type { ResourceUnit, TimeDisplayUnit } from '../types/oni';

export const CYCLE_SECONDS = 600;

const nf0 = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 2 });

export function formatNumber(value: number): string {
  const abs = Math.abs(value);
  if (abs === 0) return '0';
  if (abs >= 100) return nf0.format(value);
  if (abs >= 10) return nf1.format(value);
  if (abs >= 0.01) return nf2.format(value);
  return value.toFixed(3).replace('.', ',');
}

export interface FormattedRate {
  valueText: string;
  unitText: string;
  fullText: string;
}

/**
 * Konwertuje wartość bazową na sekundę (g/s, kcal/s, W, DTU/s, szt./s)
 * na czytelną wartość w jednostce /s lub /cykl z polskim formatowaniem.
 */
export function formatRate(
  ratePerSec: number,
  unit: ResourceUnit,
  timeUnit: TimeDisplayUnit,
  options?: { signed?: boolean; compact?: boolean }
): FormattedRate {
  const signed = options?.signed ?? false;
  const compact = options?.compact ?? false;
  const multiplier = timeUnit === 'cycle' ? CYCLE_SECONDS : 1;
  const suffix = timeUnit === 'cycle' ? '/cykl' : '/s';
  const raw = ratePerSec * multiplier;
  const abs = Math.abs(raw);
  const signPrefix = signed ? (raw > 1e-9 ? '+' : raw < -1e-9 ? '-' : '') : raw < -1e-9 ? '-' : '';
  const magnitude = Math.abs(raw);

  if (unit === 'mass') {
    if (abs >= 1_000_000) {
      const val = formatNumber(magnitude / 1_000_000);
      const u = compact ? 't' : `t${suffix}`;
      return { valueText: `${signPrefix}${val}`, unitText: u, fullText: `${signPrefix}${val} ${u}` };
    }
    if (abs >= 1_000) {
      const val = formatNumber(magnitude / 1_000);
      const u = compact ? 'kg' : `kg${suffix}`;
      return { valueText: `${signPrefix}${val}`, unitText: u, fullText: `${signPrefix}${val} ${u}` };
    }
    const val = formatNumber(magnitude);
    const u = compact ? 'g' : `g${suffix}`;
    return { valueText: `${signPrefix}${val}`, unitText: u, fullText: `${signPrefix}${val} ${u}` };
  }

  if (unit === 'power') {
    // Moc w ONI wyświetlamy zwykle w W/kW niezależnie od czasu,
    // a w trybie /cykl w J/cykl tylko gdy compact=false? Dla czytelności gracze ONI
    // zawsze myślą o bilansie energetycznym w W/kW (moc) albo kJ/cykl (energia).
    if (timeUnit === 'cycle') {
      if (abs >= 1_000_000) {
        const val = formatNumber(magnitude / 1_000_000);
        const u = compact ? 'MJ' : 'MJ/cykl';
        return { valueText: `${signPrefix}${val}`, unitText: u, fullText: `${signPrefix}${val} ${u}` };
      }
      if (abs >= 1_000) {
        const val = formatNumber(magnitude / 1_000);
        const u = compact ? 'kJ' : 'kJ/cykl';
        return { valueText: `${signPrefix}${val}`, unitText: u, fullText: `${signPrefix}${val} ${u}` };
      }
      const val = formatNumber(magnitude);
      const u = compact ? 'J' : 'J/cykl';
      return { valueText: `${signPrefix}${val}`, unitText: u, fullText: `${signPrefix}${val} ${u}` };
    }
    if (abs >= 1_000) {
      const val = formatNumber(magnitude / 1_000);
      return { valueText: `${signPrefix}${val}`, unitText: 'kW', fullText: `${signPrefix}${val} kW` };
    }
    const val = formatNumber(magnitude);
    return { valueText: `${signPrefix}${val}`, unitText: 'W', fullText: `${signPrefix}${val} W` };
  }

  if (unit === 'heat') {
    if (abs >= 1_000_000) {
      const val = formatNumber(magnitude / 1_000_000);
      const u = compact ? 'MDTU' : `MDTU${suffix}`;
      return { valueText: `${signPrefix}${val}`, unitText: u, fullText: `${signPrefix}${val} ${u}` };
    }
    if (abs >= 1_000) {
      const val = formatNumber(magnitude / 1_000);
      const u = compact ? 'kDTU' : `kDTU${suffix}`;
      return { valueText: `${signPrefix}${val}`, unitText: u, fullText: `${signPrefix}${val} ${u}` };
    }
    const val = formatNumber(magnitude);
    const u = compact ? 'DTU' : `DTU${suffix}`;
    return { valueText: `${signPrefix}${val}`, unitText: u, fullText: `${signPrefix}${val} ${u}` };
  }

  if (unit === 'kcal') {
    if (abs >= 1_000_000) {
      const val = formatNumber(magnitude / 1_000_000);
      const u = compact ? 'M kcal' : `M kcal${suffix}`;
      return { valueText: `${signPrefix}${val}`, unitText: u, fullText: `${signPrefix}${val} ${u}` };
    }
    const val = formatNumber(magnitude);
    const u = compact ? 'kcal' : `kcal${suffix}`;
    return { valueText: `${signPrefix}${val}`, unitText: u, fullText: `${signPrefix}${val} ${u}` };
  }

  const val = formatNumber(magnitude);
  const u = compact ? 'szt.' : `szt.${suffix}`;
  return { valueText: `${signPrefix}${val}`, unitText: u, fullText: `${signPrefix}${val} ${u}` };
}

/**
 * Pomocnik do wyświetlania mocy chwilowej zawsze w W / kW (np. na kartach KPI i budynków).
 */
export function formatWatts(watts: number, signed = false): string {
  const abs = Math.abs(watts);
  const signPrefix = signed ? (watts > 1e-6 ? '+' : watts < -1e-6 ? '-' : '') : watts < -1e-6 ? '-' : '';
  if (abs >= 1_000) {
    return `${signPrefix}${formatNumber(abs / 1_000)} kW`;
  }
  return `${signPrefix}${formatNumber(abs)} W`;
}

/**
 * Pomocnik do wyświetlania ciepła zawsze w DTU/s / kDTU/s / MDTU/s.
 */
export function formatHeatPerSec(dtuPerSec: number, signed = false): string {
  return formatRate(dtuPerSec, 'heat', 'second', { signed }).fullText;
}

/**
 * Formatowanie stanu zapasu (kg dla masy, kcal, kJ, szt.) dla pola „Zapas”.
 */
export function stockUnitLabel(unit: ResourceUnit): string {
  switch (unit) {
    case 'mass':
      return 'kg';
    case 'kcal':
      return 'kcal';
    case 'power':
      return 'kJ';
    case 'heat':
      return 'kDTU';
    case 'count':
      return 'szt.';
  }
}

export function stockInputToBase(displayValue: number, unit: ResourceUnit): number {
  switch (unit) {
    case 'mass':
    case 'power':
    case 'heat':
      return displayValue * 1_000;
    default:
      return displayValue;
  }
}

export function stockBaseToInput(baseValue: number, unit: ResourceUnit): number {
  switch (unit) {
    case 'mass':
    case 'power':
    case 'heat':
      return baseValue / 1_000;
    default:
      return baseValue;
  }
}

export function formatCyclesRemaining(cycles: number): string {
  if (!Number.isFinite(cycles) || cycles <= 0) return '0 cykli';
  if (cycles >= 999) return '>999 cykli';
  if (cycles >= 10) return `${nf0.format(cycles)} cykli`;
  return `${nf1.format(cycles)} cykli`;
}

export function formatPercent(pct: number): string {
  if (pct <= 0) return '0%';
  if (pct < 1) return '<1%';
  return `${Math.round(pct)}%`;
}

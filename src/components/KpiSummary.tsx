import { Wind, Wheat, Zap, Flame, AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { CalculationResult, TimeDisplayUnit } from '../types/oni';
import { formatHeatPerSec, formatRate, formatWatts } from '../engine/units';

interface KpiSummaryProps {
  result: CalculationResult;
  timeUnit: TimeDisplayUnit;
  onQuickFilter: (filter: { category?: string; status?: string; selectResourceId?: string }) => void;
}

export function KpiSummary({ result, timeUnit, onQuickFilter }: KpiSummaryProps) {
  const o2 = result.resources['oxygen'];
  const kcal = result.resources['calories'];
  const power = result.resources['power'];
  const heat = result.resources['heat'];

  const o2Text = o2 ? formatRate(o2.netPerSec, 'mass', timeUnit, { signed: true }) : null;
  const kcalText = kcal ? formatRate(kcal.netPerSec, 'kcal', timeUnit, { signed: true }) : null;
  const powerNetW = power?.netPerSec ?? 0;
  const heatNet = heat?.netPerSec ?? 0;
  const deficitCount = result.deficitIds.length;

  const badgeClass = (val: number) =>
    val > 1e-3
      ? 'bg-[var(--green-soft)] text-[#86efac]'
      : val < -1e-3
        ? 'bg-[var(--red-soft)] text-[#fca5a5]'
        : 'bg-[var(--cyan-soft)] text-[#7dd3fc]';

  return (
    <section
      className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3"
      aria-label="Podsumowanie kluczowych zasobów"
    >
      {/* Tlen */}
      <button
        type="button"
        onClick={() => onQuickFilter({ category: 'gas', selectResourceId: 'oxygen' })}
        className="hud-card p-3.5 text-left cursor-pointer"
      >
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>Tlen (O₂)</span>
          <Wind size={15} className="text-[var(--cyan)]" />
        </div>
        <div className="mt-2 font-mono-num text-xl font-bold tracking-tight text-[var(--text)]">
          {o2Text ? o2Text.valueText : '0'}{' '}
          <span className="text-xs font-medium text-[var(--text-muted)]">
            {o2Text ? o2Text.unitText : timeUnit === 'cycle' ? 'kg/cykl' : 'g/s'}
          </span>
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${badgeClass(o2?.netPerSec ?? 0)}`}>
            {!o2 ? 'Brak danych' : o2.netPerSec >= 0 ? 'Nadwyżka' : 'Deficyt'}
          </span>
        </div>
      </button>

      {/* Kalorie */}
      <button
        type="button"
        onClick={() => onQuickFilter({ category: 'food', selectResourceId: 'calories' })}
        className="hud-card p-3.5 text-left cursor-pointer"
      >
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>Kalorie (gotowe)</span>
          <Wheat size={15} className="text-[var(--green)]" />
        </div>
        <div className="mt-2 font-mono-num text-xl font-bold tracking-tight text-[var(--text)]">
          {kcalText ? kcalText.valueText : '0'}{' '}
          <span className="text-xs font-medium text-[var(--text-muted)]">
            {kcalText ? kcalText.unitText : timeUnit === 'cycle' ? 'kcal/cykl' : 'kcal/s'}
          </span>
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${badgeClass(kcal?.netPerSec ?? 0)}`}>
            {!kcal ? 'Brak danych' : kcal.netPerSec >= 0 ? 'Nadwyżka' : 'Deficyt'}
          </span>
        </div>
      </button>

      {/* Energia */}
      <button
        type="button"
        onClick={() => onQuickFilter({ category: 'power', selectResourceId: 'power' })}
        className="hud-card p-3.5 text-left cursor-pointer"
      >
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>Energia netto</span>
          <Zap size={15} className="text-[var(--amber)]" />
        </div>
        <div className="mt-2 font-mono-num text-xl font-bold tracking-tight text-[var(--text)]">
          {formatWatts(powerNetW, true)}
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${badgeClass(powerNetW)}`}>
            {powerNetW >= 0 ? 'Bilans dodatni' : 'Brakuje mocy'}
          </span>
        </div>
      </button>

      {/* Ciepło */}
      <button
        type="button"
        onClick={() => onQuickFilter({ category: 'heat', selectResourceId: 'heat' })}
        className="hud-card p-3.5 text-left cursor-pointer"
      >
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>Ciepło netto</span>
          <Flame size={15} className="text-[var(--coral)]" />
        </div>
        <div className="mt-2 font-mono-num text-xl font-bold tracking-tight text-[var(--text)]">
          {formatHeatPerSec(heatNet, true)}
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
              heatNet > 0
                ? 'bg-[var(--coral-soft)] text-[#fda4af]'
                : 'bg-[var(--cyan-soft)] text-[#7dd3fc]'
            }`}
          >
            {heatNet > 0 ? 'Nagrzewanie' : heatNet < 0 ? 'Chłodzenie' : 'Stabilne'}
          </span>
        </div>
      </button>

      {/* Deficyty */}
      <button
        type="button"
        onClick={() => onQuickFilter({ category: 'all', status: deficitCount > 0 ? 'deficit' : 'active' })}
        className="hud-card p-3.5 text-left cursor-pointer col-span-2 md:col-span-1"
      >
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>Deficyty</span>
          {deficitCount > 0 ? (
            <AlertTriangle size={15} className="text-[var(--red)]" />
          ) : (
            <CheckCircle2 size={15} className="text-[var(--green)]" />
          )}
        </div>
        <div className="mt-2 font-mono-num text-xl font-bold tracking-tight text-[var(--text)]">
          {deficitCount}
        </div>
        <div className="mt-2 flex items-center gap-1.5">
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
              deficitCount > 0
                ? 'bg-[var(--red-soft)] text-[#fca5a5]'
                : 'bg-[var(--green-soft)] text-[#86efac]'
            }`}
          >
            {deficitCount > 0 ? 'Kliknij, aby filtrować' : 'Wszystko pokryte'}
          </span>
        </div>
      </button>
    </section>
  );
}

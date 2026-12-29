import {
  Scale,
  LayoutGrid,
  GitFork,
  Users,
  Factory,
  Sprout,
  Flame,
  Settings,
  X,
} from 'lucide-react';
import type { AppView } from '../types/oni';

interface SidebarNavProps {
  activeView: AppView;
  onSelect: (view: AppView) => void;
  deficitCount: number;
  intermediateCount: number;
  zoneCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  icon: typeof Scale;
  badgeType?: 'deficit' | 'intermediate' | 'zones';
}> = [
  { id: 'balance', label: 'Bilans', icon: Scale, badgeType: 'deficit' },
  { id: 'zones', label: 'Obszary', icon: LayoutGrid, badgeType: 'zones' },
  { id: 'flows', label: 'Przepływy', icon: GitFork, badgeType: 'intermediate' },
  { id: 'duplicants', label: 'Duplikanci', icon: Users },
  { id: 'buildings', label: 'Budynki', icon: Factory },
  { id: 'bio', label: 'Farmy i Rancza', icon: Sprout },
  { id: 'geysers', label: 'Gejzery', icon: Flame },
  { id: 'settings', label: 'Ustawienia', icon: Settings },
];

export function SidebarNav({
  activeView,
  onSelect,
  deficitCount,
  intermediateCount,
  zoneCount,
  mobileOpen,
  onCloseMobile,
}: SidebarNavProps) {
  const renderNavContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-[var(--border)] shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[rgba(56,189,248,0.14)] border border-[rgba(56,189,248,0.35)] flex items-center justify-center">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" stroke="#38bdf8" strokeWidth="2.2" />
              <circle cx="18.5" cy="17.5" r="2.8" fill="#2dd4bf" />
              <circle cx="8.5" cy="9" r="1.5" fill="#bae6fd" opacity="0.8" />
            </svg>
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight leading-tight text-[var(--text)]">
              oxyMod
            </div>
            <div className="text-[10px] uppercase tracking-widest text-[var(--text-dim)] leading-tight">
              Planer ONI
            </div>
          </div>
        </div>
        <button
          type="button"
          className="lg:hidden hud-btn !p-1.5"
          onClick={onCloseMobile}
          aria-label="Zamknij menu"
        >
          <X size={15} />
        </button>
      </div>

      {/* Menu */}
      <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto" aria-label="Nawigacja główna">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          let badge: { text: string; className: string } | null = null;
          if (item.badgeType === 'deficit' && deficitCount > 0) {
            badge = {
              text: String(deficitCount),
              className: 'bg-[var(--red-soft)] text-[#fca5a5] border-[rgba(239,68,68,0.35)]',
            };
          } else if (item.badgeType === 'intermediate' && intermediateCount > 0) {
            badge = {
              text: String(intermediateCount),
              className: 'bg-[var(--amber-soft)] text-[#fcd34d] border-[rgba(245,158,11,0.35)]',
            };
          } else if (item.badgeType === 'zones' && zoneCount > 0) {
            badge = {
              text: String(zoneCount),
              className: 'bg-[var(--bg-accent)] text-[var(--text-muted)] border-[var(--border)]',
            };
          }

          return (
            <button
              key={item.id}
              type="button"
              id={`nav-${item.id}`}
              onClick={() => {
                onSelect(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium cursor-pointer transition-colors ${
                active
                  ? 'bg-[var(--cyan-soft)] text-[#e0f2fe] border border-[rgba(56,189,248,0.35)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-elevated)] border border-transparent'
              }`}
            >
              <Icon size={16} className={active ? 'text-[var(--cyan)]' : ''} />
              <span className="flex-1 text-left">{item.label}</span>
              {badge && (
                <span
                  className={`text-[10px] font-mono-num font-semibold px-1.5 py-0.5 rounded-full border ${badge.className}`}
                >
                  {badge.text}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Stopka */}
      <div className="p-3 border-t border-[var(--border)] text-[11px] text-[var(--text-dim)]">
        <div className="flex items-center justify-between">
          <span>oxyMod v1.0</span>
          <span className="font-mono-num">U56 + 5 DLC</span>
        </div>
        <div className="mt-1 text-[10px]">
          Skrót: <kbd className="px-1 py-0.5 rounded bg-[var(--bg-accent)] border border-[var(--border)] text-[var(--text-muted)]">/</kbd> szukaj
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-48 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--bg-accent)] h-screen sticky top-0">
        {renderNavContent()}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={onCloseMobile} />
          <aside className="relative z-10 w-60 max-w-[80vw] bg-[var(--bg-accent)] border-r border-[var(--border)] h-full shadow-2xl">
            {renderNavContent()}
          </aside>
        </div>
      )}
    </>
  );
}

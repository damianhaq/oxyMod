import { useState } from 'react';
import { X } from 'lucide-react';
import type { Zone, ZoneTag } from '../types/oni';
import { ZONE_COLOR_PRESETS, ZONE_TAG_META } from '../data/resources';

interface ZoneModalProps {
  initial?: Zone;
  asteroidId: string;
  onSave: (data: { name: string; tag: ZoneTag; color: string; notes?: string }) => void;
  onClose: () => void;
}

const TAG_LIST = Object.keys(ZONE_TAG_META) as ZoneTag[];

export function ZoneModal({ initial, onSave, onClose }: ZoneModalProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [tag, setTag] = useState<ZoneTag>(initial?.tag ?? 'farms');
  const [color, setColor] = useState(initial?.color ?? ZONE_TAG_META['farms'].color);
  const [notes, setNotes] = useState(initial?.notes ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({ name: name.trim(), tag, color, notes: notes.trim() || undefined });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
      <div className="hud-panel w-full max-w-md p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-[var(--text)]">
            {initial ? 'Edytuj obszar' : 'Nowy obszar / strefa'}
          </h2>
          <button type="button" onClick={onClose} className="hud-btn !p-1.5">
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              Nazwa obszaru
            </label>
            <input
              autoFocus
              id="input-zone-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="np. Farma #4 — Sleet Wheat"
              className="hud-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Grupa / typ (do szybkiego sumowania naraz)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {TAG_LIST.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTag(t);
                    if (!initial) setColor(ZONE_TAG_META[t].color);
                  }}
                  className={`hud-pill !py-1 !px-2.5 ${tag === t ? 'hud-pill-active' : ''}`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ background: ZONE_TAG_META[t].color }}
                  />
                  {ZONE_TAG_META[t].labelPl}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Kolor akcentu na wykresach
            </label>
            <div className="flex flex-wrap gap-2">
              {ZONE_COLOR_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-7 h-7 rounded-full cursor-pointer transition-transform ${
                    color === c ? 'scale-110 ring-2 ring-white' : 'hover:scale-105'
                  }`}
                  style={{ background: c }}
                  aria-label={`Kolor ${c}`}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              Notatka (opcjonalnie)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="np. 2 piętra hydroponiki pod chłodzeniem"
              className="hud-input w-full px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="hud-btn" onClick={onClose}>
              Anuluj
            </button>
            <button type="submit" id="btn-save-zone" className="hud-btn hud-btn-primary">
              {initial ? 'Zapisz zmiany' : 'Utwórz obszar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

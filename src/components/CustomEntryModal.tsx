import { useState } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import type { CatalogEntry, DlcId, ResourceFlow } from '../types/oni';
import { DLC_META, RESOURCES } from '../data/resources';
import { makeId } from '../state/colonyReducer';

interface CustomEntryModalProps {
  onSave: (item: CatalogEntry) => void;
  onClose: () => void;
}

export function CustomEntryModal({ onSave, onClose }: CustomEntryModalProps) {
  const [namePl, setNamePl] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [dlc, setDlc] = useState<DlcId>('aquatic');
  const [inputs, setInputs] = useState<Array<{ resourceId: string; ratePerSec: number }>>([]);
  const [outputs, setOutputs] = useState<Array<{ resourceId: string; ratePerSec: number }>>([
    { resourceId: 'oxygen', ratePerSec: 100 },
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!namePl.trim()) return;
    const item: CatalogEntry = {
      id: makeId('custom'),
      kind: 'custom',
      category: 'Własne',
      dlc,
      namePl: namePl.trim(),
      nameEn: nameEn.trim() || namePl.trim(),
      descriptionPl: 'Własny wpis użytkownika',
      defaultUptimePct: 100,
      inputs: inputs.filter((i) => i.ratePerSec > 0) as ResourceFlow[],
      outputs: outputs.filter((o) => o.ratePerSec > 0) as ResourceFlow[],
      verified: true,
    };
    onSave(item);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
      <div className="hud-panel w-full max-w-lg max-h-[85vh] overflow-y-auto p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-[var(--text)]">Własny budynek / receptura</h2>
          <button type="button" onClick={onClose} className="hud-btn !p-1.5">
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[var(--text-muted)] mb-1">Nazwa (PL)</label>
              <input
                autoFocus
                required
                type="text"
                value={namePl}
                onChange={(e) => setNamePl(e.target.value)}
                placeholder="np. Mój reaktor z moda"
                className="hud-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[var(--text-muted)] mb-1">Nazwa (EN, opcjonalnie)</label>
              <input
                type="text"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="np. Custom Reactor"
                className="hud-input w-full px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-[var(--text-muted)] mb-1">Tag DLC</label>
            <select
              value={dlc}
              onChange={(e) => setDlc(e.target.value as DlcId)}
              className="hud-select w-full px-3 py-2 text-xs"
            >
              {(Object.keys(DLC_META) as DlcId[]).map((d) => (
                <option key={d} value={d}>
                  {DLC_META[d].labelPl}
                </option>
              ))}
            </select>
          </div>

          {/* Wejścia */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[var(--text)]">Wejścia (zużycie na sekundę: g/s, W, DTU/s)</span>
              <button
                type="button"
                className="hud-btn !py-1 !px-2 !text-[11px]"
                onClick={() => setInputs((p) => [...p, { resourceId: 'water', ratePerSec: 100 }])}
              >
                <Plus size={12} /> Dodaj
              </button>
            </div>
            {inputs.map((inp, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <select
                  value={inp.resourceId}
                  onChange={(e) =>
                    setInputs((p) => p.map((x, i) => (i === idx ? { ...x, resourceId: e.target.value } : x)))
                  }
                  className="hud-select flex-1 px-2 py-1.5 text-xs"
                >
                  {RESOURCES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.namePl} ({r.symbol})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={inp.ratePerSec}
                  onChange={(e) =>
                    setInputs((p) =>
                      p.map((x, i) => (i === idx ? { ...x, ratePerSec: Number(e.target.value) || 0 } : x))
                    )
                  }
                  className="hud-input w-24 px-2 py-1.5 text-xs font-mono-num"
                />
                <button
                  type="button"
                  className="hud-btn !p-1.5 hover:!text-[#fca5a5]"
                  onClick={() => setInputs((p) => p.filter((_, i) => i !== idx))}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>

          {/* Wyjścia */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[var(--text)]">Wyjścia (produkcja na sekundę: g/s, W, DTU/s)</span>
              <button
                type="button"
                className="hud-btn !py-1 !px-2 !text-[11px]"
                onClick={() => setOutputs((p) => [...p, { resourceId: 'oxygen', ratePerSec: 100 }])}
              >
                <Plus size={12} /> Dodaj
              </button>
            </div>
            {outputs.map((out, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <select
                  value={out.resourceId}
                  onChange={(e) =>
                    setOutputs((p) => p.map((x, i) => (i === idx ? { ...x, resourceId: e.target.value } : x)))
                  }
                  className="hud-select flex-1 px-2 py-1.5 text-xs"
                >
                  {RESOURCES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.namePl} ({r.symbol})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={out.ratePerSec}
                  onChange={(e) =>
                    setOutputs((p) =>
                      p.map((x, i) => (i === idx ? { ...x, ratePerSec: Number(e.target.value) || 0 } : x))
                    )
                  }
                  className="hud-input w-24 px-2 py-1.5 text-xs font-mono-num"
                />
                <button
                  type="button"
                  className="hud-btn !p-1.5 hover:!text-[#fca5a5]"
                  onClick={() => setOutputs((p) => p.filter((_, i) => i !== idx))}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
            <button type="button" className="hud-btn" onClick={onClose}>
              Anuluj
            </button>
            <button type="submit" className="hud-btn hud-btn-primary">
              Zapisz i dodaj do kolonii
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

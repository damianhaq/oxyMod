import type { BalanceSuggestion, CatalogEntry, DlcId } from '../types/oni';
import { getAllCatalogEntries } from '../data/catalog';

/**
 * Sugeruje konkretne budynki / rośliny / zwierzęta, które potrafią uzupełnić deficyt danego zasobu
 * (z poszanowaniem włączonych DLC).
 */
export function getSuggestionsForDeficit(
  resourceId: string,
  deficitPerSec: number,
  enabledDlcs: Record<DlcId, boolean>,
  customCatalog: CatalogEntry[],
  limit = 4
): BalanceSuggestion[] {
  const needed = Math.abs(deficitPerSec);
  if (needed <= 1e-6) return [];

  const catalog = getAllCatalogEntries(customCatalog).filter(
    (item) => enabledDlcs[item.dlc] || item.kind === 'custom'
  );

  const candidates: BalanceSuggestion[] = [];

  for (const item of catalog) {
    // 1. Bezpośrednie wyjścia
    const directOut = item.outputs.find((o) => o.resourceId === resourceId);
    if (directOut && directOut.ratePerSec > 1e-6) {
      candidates.push({
        catalogId: item.id,
        namePl: item.namePl,
        nameEn: item.nameEn,
        kind: item.kind,
        unitsNeeded: needed / directOut.ratePerSec,
        ratePerUnitPerSec: directOut.ratePerSec,
        dlc: item.dlc,
      });
      continue;
    }

    // 2. Dla ciepła (usuwanie ciepła): wejście 'heat' w urządzeniu chłodzącym!
    if (resourceId === 'heat') continue;

    // 3. Receptury (najlepsza pod kątem tego zasobu)
    if (item.recipes && item.recipes.length > 0) {
      let bestRate = 0;
      for (const r of item.recipes) {
        if (resourceId === 'power' && r.powerDeltaW && r.powerDeltaW > bestRate) {
          bestRate = r.powerDeltaW;
        }
        const out = r.outputs.find((o) => o.resourceId === resourceId);
        if (out && out.ratePerSec > bestRate) {
          bestRate = out.ratePerSec;
        }
      }
      if (bestRate > 1e-6) {
        candidates.push({
          catalogId: item.id,
          namePl: item.namePl,
          nameEn: item.nameEn,
          kind: item.kind,
          unitsNeeded: needed / bestRate,
          ratePerUnitPerSec: bestRate,
          dlc: item.dlc,
        });
      }
    }
  }

  return candidates
    .sort((a, b) => a.unitsNeeded - b.unitsNeeded)
    .slice(0, limit);
}

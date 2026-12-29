# oxyMod — Planer i Dashboard Bilansu Zasobów (Oxygen Not Included)

Przejrzysta aplikacja webowa do planowania produkcji, zużycia oraz przepływów półproduktów między obszarami w grze **Oxygen Not Included** (podstawka + wszystkie DLC: *Spaced Out!*, *The Frosty Planet Pack*, *The Bionic Booster Pack*, *The Prehistoric Planet Pack*, *The Aquatic Planet Pack*).

## Funkcje
- **Pełny bilans 6 kategorii**: Gazy, Ciecze, Materiały stałe, Jedzenie (`kcal`), Energia (`W`/`kW` lub `kJ/cykl`), Ciepło (`DTU/s`).
- **Własne obszary / strefy (`Obszary`)**: np. 3 osobne farmy (`Farma #1`, `Farma #2`, `Farma #3`) — widzisz wejścia/wyjścia każdej osobno, możesz je duplikować, wyłączać (`Wł./Wył.`), **zaznaczać kilka naraz** (lub całą grupę `Farmy (3)`) i porównywać na skumulowanym wykresie **Razem**.
- **Półprodukty i łańcuchy (`Przepływy`)**: automatycznie wykrywa **`⇄ Półprodukt`** między projektami (np. *Ranczo Hatchy → Węgiel → Elektrownia*, *Farma → Kuchnia*, *Sektor mieszkalny → pH₂O → Oczyszczalnia*) oraz **`↺ Obieg lokalny`** (np. *H₂* wewnątrz *SPOM*).
- **Czysty start bez przykładowych danych**: aplikacja otwiera się z pustą kolonią (`localStorage` v2). Gotowe przykłady są opcjonalne pod przyciskiem **`Szablony`** w nagłówku.
- **Interaktywna plansza przepływów (`Przepływy → Plansza`)**: twórz własne obszary, przeciągaj karty po siatce i **łącz je liniami od prawej kropki wyjściowej (`●`) do lewej kropki wejściowej (`○`)**. Linie obsługują tryb automatyczny z bilansu lub ręczny, omijają karty pośrednie, a kliknięcie linii lub etykiety otwiera edycję. Dodatkowo: **`Połącz wykryte`**, **`Ułóż`** (auto-layout), zoom/pan, zakładka **`Połączenia`** oraz **`Wykresy i „Co jeśli?”`**.
- **Polski interfejs z przełącznikiem `PL | PL+EN`** oraz jednostek **`/ cykl | / s`** (`1 cykl = 600 s`).
- **Zapis lokalny w `localStorage` + Eksport/Import JSON** + opcjonalne szablony kolonii.

## Testowanie na żywo (GitHub Pages)
Po jednorazowym ustawieniu na GitHubie (`Settings → Pages → Build and deployment → Source: GitHub Actions`) aplikacja działa pod adresem:
**`https://damianhaq.github.io/oxyMod/`**

## Uruchomienie i testy lokalne
```bash
npm install
npm run dev       # lokalny podgląd z hot-reload
npm run test      # testy jednostkowe Vitest (matematyka, strefy, półprodukty, JSON)
npm run typecheck # weryfikacja typów TypeScript
npm run build     # build produkcyjny pod GitHub Pages (/oxyMod/)
npm run preview   # podgląd paczki produkcyjnej
```

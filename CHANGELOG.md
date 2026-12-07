# Changelog

## 2.0.0

- A card is due only while its control is in sight: at least 44 points of it across and down (`TOUR_IN_SIGHT`), or all of it where it is smaller, by a measure of sight the application hands in. Before, a control drawn at any size counted, on the screen or off it. A card still rings the whole control.
- `dueCards(items, seen, sight)` and `showingRect(items, id, sight)` take the measure of sight, a `TourSight`. `showingRect` answers `undefined` once the control is out of sight, as it does once it has gone. Only the controls in sight are put in page order.
- Measures of sight: `windowSight(screen)`, the part inside the window; and `clipSight(screen)`, also inside every clipping box the application names with `TourClipBox` (`TourUnclipped` for a portal's content), made afresh for each look because it measures each box once. `isInSight` is the rule.
- `useTourItem` registers the innermost `TourClipBox` round the control as `TourItem.clip`, which every item now has (`null` for none).
- Looking and stillness: `TOUR_LOOK_MS` (100), `TOUR_STILL_MS` (200), `createTourStillness()` and `anyUnseen(items, seen)`.
- Moving from 1.x: pass a measure of sight to `dueCards` and `showingRect`; if it is `clipSight`, wrap each box that cuts off a control with a card in `TourClipBox`; look every `TOUR_LOOK_MS` while no card shows and `anyUnseen` holds, rather than only when the registry or the record changes; and show the first due card only once `createTourStillness` says it is still. An item registered by hand needs `clip`.

## 1.1.0

- A card may be `interactable`: the user may use what it rings while it shows, and Next moves on whether they have or not.

## 1.0.0

- The first version: a card's declaration and `tourCardFaults`; the record, `readTourSeen`, `isUnseen`, `cardsSeen` and `isNewcomer`; the registry, its provider and `useTourItem`; `dueCards` and `showingRect`, in page order; `decideTour`, `tourProgress` and `isLastCard`; and `placeTourCard`.

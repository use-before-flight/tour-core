# Changelog

## 2.0.0

- A card is due only while its control is in sight: at least 44 points of it across and down (`TOUR_IN_SIGHT`), or all of it where it is smaller, by a measure of sight the application hands in. Before, a control drawn at any size counted, on the screen or off it. A card still rings the whole control.
- Skip still marks every due card seen, so it now leaves unseen a card whose control is out of sight, which shows, as a tour of its own, once its control comes into sight. Before, Skip marked every card drawn on the page, on the screen or off it.
- `dueCards(items, seen, sight)` and `showingRect(items, id, sight)` take the measure of sight, a `TourSight`. `showingRect` answers `undefined` once the control is out of sight, as it does once it has gone. Only the controls in sight are put in page order.
- Measures of sight: `windowSight(screen)`, the part inside the window; and `clipSight(screen, registry)`, also inside every clipping box that holds the control. `isInSight` is the rule.
- Clipping boxes: the application wraps each box that cuts off a control with a card in `TourClipBox`, which registers the box's element with the registry (`registerClipBox`); `clipBoxes()` answers them, for `clipSight`. A box cuts off the controls its element holds, so a portal's content drawn outside it is not cut off. It cuts them off at its border box.
- Layers: the application wraps content drawn over the page from inside a box (a React Native `Modal`'s content; on the web, an element with `position: fixed`, or one in the top layer) in `TourLayer`, which registers its element (`registerLayer`, `layers()`). A box that holds a layer does not cut off what the layer holds. A layer hides nothing beneath it, so an application does not look while a dialog or a sheet hides the page.
- Looking: `TOUR_LOOK_MS` (100) and `anyUnseen(items, seen)`. A control comes into sight as the user scrolls, with nothing registering and the record unchanged, so a conductor looks on a timer while no card shows and a registered card is unseen. A card shows at the first look that finds it due, even while the page moves, so the application moves the card with its control at every frame.
- `decideTour` withdraws a card showing once its control is out of sight, as it does once the control has gone, and shows the next due card in its place, the progress kept.
- The refs `useTourItem`, `TourClipBox` and `TourLayer` hand out, `TourRef`s, answer the way to unregister exactly their own registration, and let go of everything they registered when handed `null` by a function that hands them on and answers nothing; a ref handed on that way belongs on one element at a time. Before, `useTourItem`'s ignored `null`, so a card handed on that way stayed registered after its control had gone. An element that takes two refs, such as a scroll view that is a clipping box with a card of its own, takes them through a function that hands the element to each.
- `placeTourCard` puts the card above or below its ring only where all of the card lies on the screen, and otherwise in the middle of it. Before, a ring past the screen's top or foot put the card off the screen with it.
- The registry tells its listeners in a microtask, once for however many changes, so once React has finished drawing; and it tells them of clipping boxes and layers as well as cards. Before, it told them at once, of cards only, so a listener that looked saw a control drawn inside a box before the box had registered, or a control whose ref was handed it again as it was drawn as gone.
- Moving from 1.x: pass a measure of sight to `dueCards` and `showingRect`; if it is `clipSight`, wrap each box that cuts off a control with a card in `TourClipBox` and each layer drawn over the page in `TourLayer`, and make a new one, `clipSight(screen, registry)`, for each look and each call of `showingRect`; look every `TOUR_LOOK_MS` while no card shows and `anyUnseen` holds, as well as whenever the registry or the record changes; and while a card shows, ask `showingRect` at every frame, moving the card with its control, and look again when it answers `undefined`.

## 1.1.0

- A card may be `interactable`: the user may use what it rings while it shows, and Next moves on whether they have or not.

## 1.0.0

- The first version: a card's declaration and `tourCardFaults`; the record, `readTourSeen`, `isUnseen`, `cardsSeen` and `isNewcomer`; the registry, its provider and `useTourItem`; `dueCards` and `showingRect`, in page order; `decideTour`, `tourProgress` and `isLastCard`; and `placeTourCard`.

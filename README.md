# tour-core

A tour of an application's own controls, for React and React Native. Each control declares the card that explains it, beside itself, and registers it as it is drawn. The tour is whichever cards the user has not seen whose controls are in sight, in the order the page draws them, worked out again at every Next. There is no tour to declare, no list of steps, and no position for any card.

It draws nothing. It holds the cards, says which are due and in what order, decides what the tour does next, and says where a card goes. The application draws the card and the highlight its own way (HTML and CSS, or React Native views), keeps the record wherever it keeps a user's settings, measures what the user can see of a control, and decides what else stands still while a card shows.

React is the one thing it imports.

## Install

From this repository, at a version's tag:

```json
"dependencies": {
  "tour-core": "github:<owner>/tour-core#v2.0.0"
}
```

The built files are committed, so nothing is built on install.

## The model

- **Card**: an id, a revision, a title and words, and optionally a condition on the record, and whether it is interactable. The id is kept on users' devices, so it is never reused for different words; raising the revision shows the card again to everyone who saw an earlier one.
- **Interactable**: a card whose control the user may use while the card shows. The application lets presses inside the ring through to the control and holds everything else still, as for any card. Using the control is never a step of the tour: Next moves on whether the user has used it or not.
- **Record**: for each card seen, the revision seen. One mark, whether the user read the card or skipped past it.
- **Point**: the unit React Native measures in; a CSS pixel on the web.
- **Measure of sight**: a function the application hands in that answers the part of a control the user can see, or `null` for none. See "Measuring what is in sight" below.
- **In sight**: at least 44 points of the control can be seen across and 44 down (`TOUR_IN_SIGHT`), or all of it in a direction where it is smaller than that, by the application's measure of sight. A sliver at the window's edge is not enough. A control with no size is never in sight; a card that rings nothing is in sight while it is registered.
- **Due**: unseen, in sight, and its condition holds.
- **Ring**: what a card rings is always the whole control, even where part of it is out of sight. What is in sight decides only whether the card is due.
- **Page order**: the order the page draws the cards' elements, an element before everything inside it. A browser's element and React Native's (0.82 onwards) both say it, through `compareDocumentPosition`.
- **Look**: the application measuring the registered controls and deciding whether a card should show.
- **Still**: the first due card has rung the same rectangle, to within a point, for a fifth of a second (`TOUR_STILL_MS`), at looks no further apart than that. While the first due card's control never stands still, such as one that pulses for good, no card shows at all, those after it in page order included, because a card shown on it would ring a moving target and the control could pass over another card's. Once it has kept moving for five seconds (`TOUR_RESTLESS_MS`), stillness warns in the console, once, naming its card, so a developer can see why no card shows. Stillness is asked only before a tour's first card, and before the next card after a card is withdrawn: Next shows the next card at once, whether its control moves or not.
- **Tour**: the cards shown one after another, from the first due card until none is due.
- **Withdrawn**: a card showing that is no longer due, because its control has gone or gone out of sight or the record marks it seen, is taken down unmarked. If another card is due, the tour is between cards, its progress kept, and the next card shows once it is still; if none is, the tour ends.

## Use

Give the page a registry:

```tsx
import { createTourRegistry, TourRegistryProvider } from 'tour-core'

const [registry] = useState(createTourRegistry)
return <TourRegistryProvider value={registry}>{app}</TourRegistryProvider>
```

Declare a control's card beside it, and register it on the element it rings:

```tsx
import type { TourCardSpec } from 'tour-core'
import { useTourItem } from 'tour-core'

export const SEARCH_CARD: TourCardSpec = {
  id: 'search',
  revision: 1,
  title: 'Search',
  body: 'Find anything by its name.',
}

const SearchBox = () => <input ref={useTourItem(SEARCH_CARD)} />
```

`useTourItem(card, 'nothing')` registers a card that rings nothing and stands in the middle of the screen; `useTourItem(card, measure)` one that rings whatever `measure` returns, for something with no element of its own. Either way the element gives the card its place in page order. A `null` card registers nothing, which is how a control declares its card only while its own state allows.

The ref answers the way to unregister its element, which React calls as the element goes, so one ref may be on two elements at once. Handed on by a function that answers nothing, it is handed `null` instead, and lets go of what it registered. To put it on an element with another ref, merge them with `mergeTourRefs(cardRef, otherRef)`, which answers the same ref for the same refs, so the element is not registered again at every drawing.

Look at the page and decide what shows. A look finds the cards due, by a measure of sight made for it (see "Measuring what is in sight" below), and decides:

- **When to look**: every `TOUR_LOOK_MS` (a tenth of a second) while no card shows and either the tour is between cards or `anyUnseen` says a registered card is unseen, because a control comes into sight as the user scrolls or a panel slides in, with nothing registering and the record unchanged; whenever `registry.subscribe` fires or the record changes, whether a card shows or not, so a card registered on a page whose cards were all seen still shows, and a card showing that the record now marks seen (on another device, say) is withdrawn; and when `showingRect` says the card showing has gone.
- **When not to look**: while the application shows a dialog, or anything else over the page, that its measure of sight does not see. A control hidden behind it would come due, and stand still while it waited. `clipSight` sees what a `TourLayer` that covers the page hides, so an application can go on looking while one shows; `windowSight` sees nothing over the page. Stillness starts again by itself when looking resumes.
- **When to decide**: at once while a card shows, so a card no longer due is withdrawn as soon as it is not. With no card showing, only once the first due card is still, so no card appears while the page is moving; or once nothing is due, which ends a tour between cards. A withdrawn card's control left sight because something moved, and the next card's control is likely moving with it.

```ts
import {
  anyUnseen,
  cardsSeen,
  clipSight,
  createTourStillness,
  decideTour,
  dueCards,
  TOUR_LOOK_MS,
} from 'tour-core'
import type { TourBetween, TourShowing, TourSight } from 'tour-core'

const isStill = createTourStillness() // one for the conductor's lifetime
let tour: TourShowing | TourBetween | null = null

const look = (sight: TourSight) => {
  const found = dueCards(registry.items(), seen, sight)
  const still = isStill(found, performance.now()) // at every look
  const showing = tour !== null && 'card' in tour
  if (!showing && !still && found.length > 0) return
  const decision = decideTour(
    tour,
    found.map(({ card }) => card),
    'look'
  )
  // decision.kind: 'stay'; 'show', with decision.showing; 'withdraw', with
  // decision.between, the tour to keep while no card shows; or 'end'.
  // decision.marks, but for 'stay': the cards to mark seen, cardsSeen(decision.marks)
}

look(clipSight(windowSize, registry)) // or another measure, made for this look
```

When Next or Skip is pressed, decide at once, without waiting for stillness: the card holds the page still, so nothing moves. `decideTour(showing, due, 'next')` or `'skip'`. Skip marks every due card seen, and only those: a card whose control is out of sight is not due, so Skip leaves it unseen, and it shows, as a tour of its own, once its control comes into sight (further down the page, say).

While a card shows, `showingRect(registry.items(), id, sight)` says what it rings now: `null` for nothing, and `undefined` when its control has gone or gone out of sight. Make the measure afresh for each call, as for each look, since a box may have moved; and when it answers `undefined`, look with that same measure, so the look sees what `showingRect` saw and withdraws the card. `tourProgress` and `isLastCard` say what the card says of the tour, and `placeTourCard` where the card goes. Read a record from storage with `readTourSeen`, which keeps each sound entry and drops the rest.

Hold every card to the rules a compiler cannot check, in a test of the application's own:

```ts
expect(tourCardFaults(ALL_CARDS)).toEqual([])
```

## Measuring what is in sight

A control's own rectangle cannot say whether the user can see it. It may lie beyond the window's edge, be cut off by a box round it (a scroll view, or any box that cuts off what overflows it), be covered by something drawn over it, or be transparent. What an application can measure of these depends on its platform, so the application hands `dueCards` and `showingRect` its measure of sight, a `TourSight`: given a registered item and the whole rectangle its card rings, the part the user can see, or `null`.

- **`windowSight(screen)`**: the part inside the window, `screen` being the window's size, a `TourSize`: `{ width, height }`, or anything that answers them, such as a DOMRect or `window.visualViewport`. For an application where nothing but the window's edge hides a control.
- **`clipSight(screen, registry)`**: the part inside the window and inside every clipping box the application names that holds the control, unless a layer that covers the page hides it. For a platform that can measure a view but cannot say what is drawn on top of it, as React Native cannot. It sees nothing else drawn over a control, so it suits an application where nothing is but its layers and what it does not look through (see "When not to look" above). It measures the boxes as it is made, so make one for each look and for each call of `showingRect`.
- **An application's own**: a web page can ask the browser what is drawn on top at points across the control (`document.elementsFromPoint`), which sees covering and clipping alike with nothing named. It answers only elements the pointer can hit, so it never finds a control styled `pointer-events: none` or inside inert content (some libraries draw a disabled button so), and it sees through an overlay styled `pointer-events: none` to the control beneath; such a measure has to treat those on their own. It must pass over the tour's own layer, which is on top while a card shows. The measure is handed the item, so it can tell a card that rings what a function measures, which has no element of its own to find.

For `clipSight`, wrap each clipping box that holds a control with a card, and put the ref it hands you on the box's own element:

```tsx
import { TourClipBox } from 'tour-core'

;<TourClipBox>{(ref) => <ScrollView ref={ref}>{rows}</ScrollView>}</TourClipBox>
```

An element that is a clipping box and also a control with a card takes both refs: `<ScrollView ref={mergeTourRefs(boxRef, cardRef)}>`.

The box registers its element with the registry while it is drawn. It cuts off the controls drawn inside its element, wherever in React they declare their cards: a control that declares its card in the component that draws the box is cut off by it, and a menu's panel drawn through a portal outside the box's element is not. A box cuts off its content inside its border and short of a scrollbar that takes room from it (a browser's classic scrollbar, on Windows and Linux), which its element's client box says, scaled as the box is drawn; an element that answers no client box cuts at its border box. Boxes nest: a control is cut off by every box that holds it. A box is asked whether it holds a control only when its rectangle does not already enclose what is in sight of the control, since only then can it cut anything off.

Content drawn over the page from inside a box, which the box does not cut off though its element holds it, is a layer: a React Native `Modal`'s content, which it draws in a window of its own; and on the web, an element with `position: fixed`, or one in the top layer, such as a dialog opened with `showModal` or a popover. Wrap it in `TourLayer`, and say whether it covers the page:

```tsx
import { TourLayer } from 'tour-core'

;<Modal>
  <TourLayer covers>{(ref) => <View ref={ref}>{sheet}</View>}</TourLayer>
</Modal>
```

A box that holds the layer does not cut off what the layer holds; a box inside the layer still does. A layer that covers the page, as a dialog or a modal sheet does, hides every control it does not hold while it is drawn, so its own controls' cards can come due while those behind it cannot; of several, the last in page order is on top. One that does not cover it, as a menu or a toolbar does not, leaves the page in sight around it, and `clipSight` does not see the controls it lies over. A card that rings nothing is never measured, so no layer hides it: a control declares one only while nothing covers the page, by passing `null` otherwise. The tour's own layer, on top while a card shows, is not one to name.

## Working on it

```sh
bun install
bun run check   # types, tests, lint, format, dist/ up to date, and the version
bun run build   # dist/, committed
```

A pull request that changes `src/` sets its version in `package.json` and describes it in a section of `CHANGELOG.md`; CI tags the version, `v` and the number, when it reaches main. If that run did not tag it, start the workflow by hand on main (`gh workflow run ci.yml --ref main`), which tags a version not yet tagged and leaves a tagged one as it is. A tag is never moved.

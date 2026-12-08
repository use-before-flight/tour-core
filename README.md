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
- **Still**: the first due card has rung the same rectangle, to within a point, for a fifth of a second (`TOUR_STILL_MS`), at looks no further apart than that. A control that never stands still, such as one that pulses for good, holds back every card after it in page order, because a card shown on it would ring a moving target and the control could pass over another card's. Once it has kept moving for five seconds (`TOUR_RESTLESS_MS`), stillness warns in the console, once, naming its card, so a developer can see why no card shows.
- **Tour**: the cards shown one after another, from the first due card until none is due.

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

Look at the page and decide what shows. A control comes into sight as the user scrolls or a panel slides in, with nothing registering and the record unchanged, so look on a timer, every `TOUR_LOOK_MS` (a tenth of a second), while no card shows and `anyUnseen` says a registered card is unseen; and show the first due card only once it is still, so no card appears while the page is moving:

```ts
import {
  anyUnseen,
  clipSight,
  createTourStillness,
  decideTour,
  dueCards,
  TOUR_LOOK_MS,
} from 'tour-core'

const isStill = createTourStillness() // one for the conductor's lifetime

// Every TOUR_LOOK_MS while no card shows and anyUnseen(registry.items(), seen):
const sight = clipSight(windowSize, registry.clipBoxes()) // or another measure
const found = dueCards(registry.items(), seen, sight)
if (isStill(found, performance.now())) {
  const due = found.map(({ card }) => card)
  const decision = decideTour(null, due, 'look')
  // decision.kind: 'stay' | 'show' (decision.showing) | 'end'
  // decision.marks: the cards to mark seen, cardsSeen(decision.marks)
}
```

When Next or Skip is pressed, decide at once, without waiting for stillness: the card holds the page still, so nothing moves. `decideTour(showing, due, 'next')` or `'skip'`.

While a card shows, `showingRect(registry.items(), id, sight)` says what it rings now (`null` for nothing; `undefined` when its control has gone or gone out of sight, so the application looks again with the card showing, which withdraws it), `tourProgress` and `isLastCard` what the card says of the tour, and `placeTourCard` where the card goes. Read a record from storage with `readTourSeen`, which keeps each sound entry and drops the rest.

Hold every card to the rules a compiler cannot check, in a test of the application's own:

```ts
expect(tourCardFaults(ALL_CARDS)).toEqual([])
```

## Measuring what is in sight

A control's own rectangle cannot say whether the user can see it. It may lie beyond the window's edge, be cut off by a box round it (a scroll view, or any box that cuts off what overflows it), be covered by something drawn over it, or be transparent. What an application can measure of these depends on its platform, so the application hands `dueCards` and `showingRect` its measure of sight, a `TourSight`: given a registered item and the whole rectangle its card rings, the part the user can see, or `null`.

- **`windowSight(screen)`**: the part inside the window, `screen` being the window's size, a `TourSize`: `{ width, height }`, or anything that answers them, such as a DOMRect or `window.visualViewport`. For an application where nothing but the window's edge hides a control.
- **`clipSight(screen, registry.clipBoxes())`**: the part inside the window and inside every clipping box the application names that holds the control. For a platform that can measure a view but cannot say what is drawn on top of it, as React Native cannot. It sees nothing drawn over a control, so it suits an application where nothing is, outside the dialogs it waits out. It measures the boxes as it is made, so make one for each look.
- **An application's own**: a web page can ask the browser what is drawn on top at points across the control (`document.elementsFromPoint`), which sees covering and clipping alike with nothing named. It must pass over the tour's own layer, which is on top while a card shows. The measure is handed the item, so it can tell a card that rings what a function measures, which has no element of its own to find.

For `clipSight`, wrap each clipping box that holds a control with a card, and put the ref it hands you on the box's own element:

```tsx
import { TourClipBox } from 'tour-core'

;<TourClipBox>{(ref) => <ScrollView ref={ref}>{rows}</ScrollView>}</TourClipBox>
```

The box registers its element with the registry while it is drawn. It cuts off the controls drawn inside its element, wherever in React they declare their cards: a control that declares its card in the component that draws the box is cut off by it, and a menu's panel drawn through a portal outside the box's element is not. Boxes nest: a control is cut off by every box that holds it. A box is asked whether it holds a control only when its rectangle does not already enclose what is in sight of the control, since only then can it cut anything off.

## Working on it

```sh
bun install
bun run check   # types, tests, lint, format, dist/ up to date, and the version
bun run build   # dist/, committed
```

A pull request that changes `src/` sets its version in `package.json` and describes it in a section of `CHANGELOG.md`; CI tags the version, `v` and the number, when it reaches main. If that run did not tag it, start the workflow by hand on main (`gh workflow run ci.yml --ref main`), which tags a version not yet tagged and leaves a tagged one as it is. A tag is never moved.

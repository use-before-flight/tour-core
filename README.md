# tour-core

A tour of an application's own controls, for React and React Native. Each control declares the card that explains it, beside itself, and registers it as it is drawn. The tour is whichever cards the user has not seen whose controls are on the page, in the order the page draws them, worked out again at every Next. There is no tour to declare, no list of steps, and no position for any card.

It draws nothing. It holds the cards, says which are due and in what order, decides what the tour does next, and says where a card goes. The application draws the card and the highlight its own way (HTML and CSS, or React Native views), keeps the record wherever it keeps a user's settings, and decides what else stands still while a card shows.

React is the one thing it imports.

## Install

From this repository, at a version's tag:

```json
"dependencies": {
  "tour-core": "github:<owner>/tour-core#v1.1.0"
}
```

The built files are committed, so nothing is built on install.

## The model

- **Card**: an id, a revision, a title and words, and optionally a condition on the record, and whether it is interactable. The id is kept on users' devices, so it is never reused for different words; raising the revision shows the card again to everyone who saw an earlier one.
- **Interactable**: a card whose control the user may use while the card shows. The application lets presses inside the ring through to the control and holds everything else still, as for any card. Using the control is never a step of the tour: Next moves on whether the user has used it or not.
- **Record**: for each card seen, the revision seen. One mark, whether the user read the card or skipped past it.
- **Drawn**: registered, with a rectangle of some size, on the screen or not. A card that rings nothing is drawn while it is registered.
- **Due**: unseen, drawn, and its condition holds.
- **Page order**: the order the page draws the cards' elements, an element before everything inside it. A browser's element and React Native's (0.82 onwards) both say it, through `compareDocumentPosition`.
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

Decide what shows, from the registry and the record, whenever either changes, and at once when Next or Skip is pressed:

```ts
import { cardsSeen, decideTour, dueCards } from 'tour-core'

const due = dueCards(registry.items(), seen).map(({ card }) => card)
const decision = decideTour(showing, due, 'next') // or 'look', or 'skip'
// decision.kind: 'stay' | 'show' (decision.showing) | 'end'
// decision.marks: the cards to mark seen, cardsSeen(decision.marks)
```

While a card shows, `showingRect(registry.items(), id)` says what it rings now (`null` for nothing, `undefined` when its control has gone), `tourProgress` and `isLastCard` what the card says of the tour, and `placeTourCard` where the card goes. Read a record from storage with `readTourSeen`, which keeps each sound entry and drops the rest.

Hold every card to the rules a compiler cannot check, in a test of the application's own:

```ts
expect(tourCardFaults(ALL_CARDS)).toEqual([])
```

## Working on it

```sh
bun install
bun run check   # types, tests, lint, format, dist/ up to date, and the version
bun run build   # dist/, committed
```

A pull request that changes `src/` sets its version in `package.json` and describes it in a section of `CHANGELOG.md`; CI tags the version, `v` and the number, when it reaches main. If that run did not tag it, start the workflow by hand on main (`gh workflow run ci.yml --ref main`), which tags a version not yet tagged and leaves a tagged one as it is. A tag is never moved.

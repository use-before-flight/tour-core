# tour-core

A tour of an application's own controls, for React Native and React DOM. Each control declares the card that explains it, beside itself, and registers it as it is drawn. The tour is whichever cards the user has not seen whose controls are drawn, in the order the page draws them, worked out again each time a card is closed. There is no tour to declare, no list of steps, and no position for any card.

It draws the cards. Rendered once round the application's page, its `Tour` component shows each due card beside its control with a ring round the control, scrolls the control into view as the card arrives, moves the ring and card with the control as the page scrolls, and takes the card down when the control goes. A card never holds the application still: the user may read it, close it, or carry on using the application round it. The application keeps the record of what the user has seen, wherever it keeps their settings, and dresses the card with its own stylesheet.

The core imports React alone. `tour-core/native` draws with React Native, on iOS and on the web through react-native-web; `tour-core/dom` draws with React DOM. Each exports the core as well.

## Install

From this repository, at a version's tag:

```json
"dependencies": {
  "tour-core": "github:<owner>/tour-core#v3.0.0"
}
```

The built files are committed, so nothing is built on install. It needs React 19, and React Native 0.82 or later for `tour-core/native`, whose elements answer the DOM's `getBoundingClientRect` and `compareDocumentPosition`.

## The model

- **Card**: an id, a revision, a title and words, and optionally a condition on the record. The id is kept on users' devices, so it is never reused for different words; raising the revision shows the card again to everyone who saw an earlier one.
- **Record**: for each card seen, the revision seen, marked as the user closes the card.
- **Drawn**: registered, with a rectangle of some size, on the screen or off it. A card that rings nothing is drawn while it is registered. A control a style hides, as by `display: none` from a class or a media query, has no size, but `Tour` does not see a style show it again, since it looks only as controls register; and one hidden by `visibility: hidden` or `opacity: 0` keeps its size, so its card would ring nothing the user can see. So an application registers no card while its control is hidden, by handing `useTourItem` `null` or by not drawing the control, as a control React does not draw registers none.
- **Due**: unseen, drawn, and its condition holds.
- **Page order**: the order the page draws the cards' elements, an element before everything inside it, as `compareDocumentPosition` answers it in a browser and in React Native. A browser answers it only within one tree, so a control drawn inside a shadow root takes whatever place among the others the browser chooses.
- **Look**: working out the due cards and deciding what shows. `Tour` looks once `firstCardDelay` has passed from its mounting, and then on the animation frame after a control registers or unregisters, so a page's registrations count once, and whenever the record changes; and decides at once as a card is closed. Nothing else changes what is due, so nothing looks again on a timer.
- **Tour**: the cards shown one after another, from the first due card until none is due. One card shows at a time.
- **Close**: the card's one button, showing ×. It marks the card showing seen, and shows the first card still due. Only the card showing is ever marked, so no card is marked seen for a user who has not seen it, and a user who wants no tour closes each card as it comes.
- **Withdrawn**: a card showing whose control has gone, or that the record now marks seen, is taken down unmarked, and the next due card shows in its place. Showing a card marks nothing, so a withdrawn card shows again once its control is drawn again.
- **Ring**: an outline round the whole of what a card explains, standing `TOUR_RING_GROWTH` points clear of it on every side, even where it runs past the screen's edge.
- **Clipping box**: a box round a control that hides whatever of the control lies outside it. In a browser, a box whose overflow is anything but visible; in React Native on iOS, a scroll view. Each renderer says below which boxes it counts.
- **On screen**: some part of what the card rings lies inside the layer the card is drawn in and inside every clipping box round its control. A card and its ring are drawn only while the card is on screen, or while it rings nothing; it is still the card showing while it is not, waiting with its control until the user scrolls it back into view.

## Use

Render `Tour` once, round the page, from the renderer for your platform, with the record, a way to add to it, your stylesheet and, if you have one, the welcome:

```tsx
import { useEffect, useState } from 'react'
import { isNewcomer, readTourSeen, Tour } from 'tour-core/dom' // or 'tour-core/native'
import type { TourCardSpec } from 'tour-core/dom'

const WELCOME: TourCardSpec = {
  id: 'welcome',
  revision: 1,
  title: 'Welcome',
  body: 'A card beside each control says what it does.',
  when: isNewcomer,
}

const App = () => {
  const [seen, setSeen] = useState(() => readTourSeen(loadSeen()))
  useEffect(() => saveSeen(seen), [seen])
  return (
    <Tour
      welcome={WELCOME}
      seen={seen}
      onSeen={(entries) => setSeen((was) => ({ ...was, ...entries }))}
      styles={tourStyles}
    >
      <Page />
    </Tour>
  )
}
```

`seen` is the record, as the application keeps it; `onSeen` hands it the entry a close marks, to add and hand back. Add it to the record as it stands when the entry arrives, as the functional update above does, not to the record as the page last drew it: a user may close two cards before the record comes back, and the second entry, added to a record without the first, would lose it. What it marks counts at once, so a record that comes back later shows no card again in the meantime. Read a record from storage with `readTourSeen`, which keeps each sound entry and drops the rest.

The welcome rings nothing and is registered on `Tour`'s own wrapper, which holds the page, so it comes first in page order. Declare it once, outside any component: a new declaration registers afresh.

Declare each control's card beside it, and register it on the element it rings:

```tsx
import { useTourItem } from 'tour-core/dom'
import type { TourCardSpec } from 'tour-core/dom'

export const SEARCH_CARD: TourCardSpec = {
  id: 'search',
  revision: 1,
  title: 'Search',
  body: 'Find anything by its name.',
}

const SearchBox = () => <input ref={useTourItem(SEARCH_CARD)} />
```

`useTourItem(card, 'nothing')` registers a card that rings nothing and stands in the middle of the screen; `useTourItem(card, measure)` one that rings whatever `measure` returns, for something with no element of its own, such as a part of a drawing. Either way the element gives the card its place in page order. A `null` card registers nothing, which is how a control declares its card only while its own state allows: `useTourItem(locked ? LOCKED_CARD : null)`. With no `Tour` above it, in a story or a test of the control alone, `useTourItem` does nothing.

Hold every card to the rules a compiler cannot check, in a test of the application's own, over every card `tourCardsIn` finds (below):

```ts
expect(tourCardFaults(tourCardsIn(SRC, require))).toEqual([])
```

### Other props

- `labels`: `{ close }`, what a screen reader calls the close button, which shows only ×: Close by default.
- `onShowing(showing)`: called whenever the card showing changes, with the card showing, a `TourShowing` (`{ card }`), or `null`; and with `null` as `Tour` goes or fails while a card shows. For an application that does something while a card shows, such as pausing a clock.
- `firstCardDelay`: how long `Tour` waits, in milliseconds, once it is drawn, before it shows any card: `TOUR_FIRST_CARD_DELAY`, 500, by default. A screen reader on the web announces only what arrives in a live region already on the page, and a card shown at once would arrive with its region and go unannounced. A test may set 0.
- `onFailure(error)`: something of the tour's threw, the application's own callbacks included. `Tour` reports it once and draws nothing more until it is mounted again; the page is drawn as before. What `onFailure` itself throws is dropped. Looks and frames run outside React, where no error boundary catches them, so `Tour` catches them itself, and keeps an error boundary of its own round the card.
- `container` (DOM only): the element the card and ring are drawn into, first in it, in place of the page's body: for an application whose page takes something by inheritance from an ancestor the body lies outside, such as a theme chosen by an attribute on its root, or which marks the card as it marks its own content. `null` draws nothing until the element is given, as one kept in state is `null` at the first drawing.
- `keepClear(ring, element)`: a rectangle the card must not cover, given the whole of what it rings, both in the window's coordinates, and the element registered; or `null`. The card stands beside the rectangle and the control together, to their left if there is room and else to their right, level with the ring: for a card explaining a row of an open menu, which should stand beside the menu. Asked at every frame, so find the menu from the element, as by walking up from it, rather than by searching the page.

## What it draws

The card holds its title, with the close button at its end, on the line of the title's first words however tall the button is, and then its words. It stands below its ring if all of it fits there, else above, centred on it and kept on the screen. Where it fits on neither, as round a panel or an edge the height of the screen, it stands beside the ring, to its left if there is room and else to its right, level with it and kept on the screen, so it is near what it explains and over none of what the user may use. It stands in the middle of the screen when it rings nothing, or has room on no side (`placeTourCard`). It is placed before it is painted, from its own size.

A card stands clear of what its control has open, such as a picker's list: it is placed round the control and the list as one, below, above or beside the two, centred on the control, and it moves as the list opens and shuts, so the user can choose from the list while the card shows. A control says what it has open as ARIA asks, on the element the card is registered on: `aria-expanded="true"`, and `aria-controls` naming the id of each thing it opened. Only that element's own attributes are read. This holds in a browser and on the web through react-native-web; on iOS, React Native gives no way to read what a control has open, and the card stands round the control alone.

Everything but the card lets presses through to the page: the user may scroll, type and press round a card, and a press that changes the page withdraws a card whose control goes. A dialog or sheet drawn over the page covers the card, which waits beneath it.

As a card arrives, its control is scrolled into view as far as a user could scroll it there, and the card and ring are drawn once some of the control can be seen: where the control starts hidden in a list, a moment after the card arrives, as the list's animated scroll brings it in. From then on, they are drawn only while some of the control can be seen, through the window and every clipping box round it. The ring is drawn whole, round the whole control, while any of it can be seen, and is not cut at a clipping box's edge; only the layer's own edge cuts it, so a ring or card reaching past the window gives no box round the layer more to scroll. A user who scrolls the control out of its list sees the card and ring go, and come back as the control does. A box only script can scroll, such as a carousel's, is never scrolled. A control a clipping box hides, such as one on a carousel's other slide, holds the tour while its card shows: the card is not drawn, and no other card shows until the user brings the control into view or it goes.

The card is a dialog named by its title, announced politely as it arrives, the first one `firstCardDelay` after `Tour` is drawn, and its close button is named by `labels.close`. On the web the card is drawn before the page, so its close button is the first thing the keyboard reaches, before the page's own controls. On the web, too:

- **A card that arrives while nothing has focus takes it on its close button**, so the card showing is the first thing the user can act on, and Enter or Space closes it. A card arrives as it becomes the card that shows (the first, or the next once one is closed or withdrawn) or as it is first drawn once its control has been scrolled into view. Nothing has focus where the page's body has it, as once the element that had it has gone, or where the layer has it. Where something in the page has focus, such as the field the user is typing in, it stays there. A card drawn again once the user has scrolled its control back into view has not arrived, and takes no focus: a user scrolling with the keyboard has nothing focused, and the close button would take their next key. Whether the close button then shows a focus ring is the browser's to decide, as for any focus moved by script.
- **As a card the keyboard is in goes**, whether closed, withdrawn or followed by the next, focus returns to the page: to the element that had it as focus moved into the card, or, where none had, as when the user pressed Tab from the top of the page or the card took focus as it arrived, to the layer, which takes focus for this alone (`tabIndex` -1, with no outline). So the next card takes focus as it arrives, or the next Tab reaches it. Focus the user has moved back to the page, or away to nothing, stays where it is.

On iOS, React Native says nothing of where VoiceOver is, so focus never moves to a card, and VoiceOver chooses where it goes as a card goes.

### The DOM renderer

`Tour` wraps the page in an element styled `display: contents`, so it has no box of its own. The card and ring are drawn through a portal, first in `document.body` or in the element `container` names, in an element of their own with no box (`display: contents`), in a layer fixed to the window. Drawn before the page, the layer is raised over it only by its class: give the `layer` slot a `z-index` above the page's own. It is fixed to the window, so no box that holds the page clips them or stacks over them, as long as no element round the container is transformed, filtered or contained, which would hold the layer to its own box instead. The card is announced from a live region already on the page as it arrives. A control is scrolled into view by each box that holds it whose overflow a user can scroll (`auto` or `scroll`), innermost first, and then by the window, each with `scrollBy`, by as little as brings the control in, inside the box's scroll padding, with a margin on each side: the larger of `TOUR_CARD_GAP` and the control's own scroll margin. Where what the user takes hold of reaches past the control's element, such as the strip round a thin divider, give the element a scroll margin of that reach and the gap, and the ring round it comes into view whole. A control longer than such a box is not scrolled while its start is in view, and otherwise its start is brought in. A box whose overflow is hidden or clipped, which only script can scroll, is left as it is, and so is the window where the page hides its overflow, or the control is drawn fixed. The scroll is smooth, and immediate where the user prefers reduced motion, whatever the page's `scroll-behavior`.

The clipping boxes round a control are found once for each element a card rings, from the computed styles of the elements round it, through a shadow root to the element it hangs on, up to the document's body, whose overflow is the window's. A box counts where its overflow, on either axis, is anything but visible, and it holds the control as a containing block: a control drawn absolute escapes every box round it up to the first one positioned, and one drawn fixed escapes them all. A box whose overflow changes while the card shows is not seen to change until the control is drawn again.

### The native renderer

`Tour` wraps the page in a `View` that fills its parent (`flex: 1`), and draws the card and ring as its first child, absolute over it and raised by `zIndex: 1`, which a `layer` style may raise further; a `Modal` is drawn in a window of its own, over them. React Native mounts a positioned view in the order of its `zIndex`, so on iOS the layer is mounted after the page; on the web react-native-web draws it first. On iOS a card is announced through `AccessibilityInfo.announceForAccessibility`; on the web, where react-native-web's does nothing, from a live region already on the page.

On the web a control is scrolled into view, and its clipping boxes found, as the DOM renderer does it, from the elements react-native-web draws. On iOS the clipping boxes round a control are the scroll views that hold it, found by the walk below: React Native does not report a plain view's overflow, so a view that hides its overflow does not hide a card, while a scroll view always clips.

On iOS, which has no `scrollIntoView`, `Tour` walks up from the control through `parentNode` to each scroll view that holds it, innermost first: a ScrollView adds its `scrollTo` to its own host element, so every ScrollView and list is found with nothing named to the tour. Where the control lies outside a scroll view whose content is larger than it, the scroll view is scrolled, animated, by as little as brings the control in with `TOUR_CARD_GAP` to spare, or brings its start in when it is longer than the scroll view, and the next scroll view out is asked with the control where that scroll will leave it. A scroll view a content inset rests above its content, as under a large title, stays where it rests while the control is in view, and is never scrolled further up than it rests. A list drawn upside down, as `inverted` draws one, is not supported: the walk would scroll it the wrong way.

## Styles

`styles` dresses each part `Tour` draws by a slot of the same name: a class name in the DOM renderer, so a CSS module or a global stylesheet serves alike, and a React Native style in the native one. Every slot is optional, and `Tour` has no look of its own, so a card with no styles is readable but plain. Where each part is, its size and the layer's place over the page are the renderer's, laid over the slot's style; everything a user would call the look is the application's.

| Slot                                                | Dresses                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `layer`                                             | The layer the card and ring are drawn in. Its `z-index` (`zIndex`), so it lies over whatever the page stacks.                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `ring`                                              | The ring: a box the size of the control grown by `TOUR_RING_GROWTH` on every side. Draw the line as a border inside it, or (DOM) an outline.                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `card`                                              | The card: surface, edge, corners, shadow, padding and width. The renderer keeps it narrower than the screen less `TOUR_SCREEN_EDGE` on each side.                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `title`, `body`                                     | The card's title and words.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `close`                                             | The close button. Make it easy to press, as large as a touch screen's smallest target (44 points across and down on iOS), with the × centred in it: the renderer keeps it on the title's line however tall it is. On the web, draw its focus ring inside it, clear of the card's words: a target that large reaches over the title's line and into the card's padding, so a ring outside it, or even on its edge, can cross them. In the DOM renderer the class dresses the × as well, and the button's hover, press and focus are the class's own pseudo-classes. |
| `closeHovered`, `closePressed`                      | Native only: the close button while a mouse is over it, and while it is pressed, laid over its style at rest, pressed last.                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `closeMark`, `closeMarkHovered`, `closeMarkPressed` | Native only: the ×, at rest, under a mouse and pressed, since a view's style does not reach the text inside it.                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

## Merging refs

The ref `useTourItem` answers registers its element as React hands it over, and answers the way to unregister it, which React calls as the element goes. To put it on an element that takes another ref, hand the element to both from a function made once, with `useCallback`:

```tsx
const ref = useCallback(
  (input: HTMLInputElement | null) => {
    inputRef.current = input
    const unregister = cardRef(input)
    return () => {
      inputRef.current = null
      unregister?.()
    }
  },
  [cardRef]
)
```

A function that answers a cleanup calls in it what the card's ref answered, since React calls the cleanup in place of handing the function `null`. One that answers nothing is handed `null` as the element goes, and so is the card's ref, which then unregisters every element it registered. A function written anew at each drawing has React take the ref away and hand it back at every drawing, unregistering and registering the card each time.

## Testing an application that uses it

`Tour` marks what it draws with fixed test ids, `data-testid` in the DOM renderer and `testID` in the native one, which react-native-web draws as `data-testid`: `tour-layer`, `tour-ring`, `tour-card`, `tour-card-title` and `tour-close`.

- **Either renderer.** Set `firstCardDelay={0}` to have the first card show at once, or wait `TOUR_FIRST_CARD_DELAY` for it. The core exports it too, so a browser test that cannot load a renderer can still build its waits from it.
- **The DOM renderer under jsdom or happy-dom.** Neither lays out, so every element measures as having no size, and only a card that rings nothing, such as the welcome, is due. To show a control's card, give its element's `getBoundingClientRect` a rectangle, and the layer's (`tour-layer`) the window's, since a card is drawn only while some of its control lies in the layer. A box round the control clips it only where the test's DOM computes the box's overflow, from a style the test gives it, so give such a box a rectangle too. Nothing is scrolled unless the test gives a box its scroll measures (`clientHeight`, `scrollHeight` and the like) and a `scrollBy`, since neither DOM lays out. A look after a control registers waits for the next animation frame, so wait for one (`findBy…`, `waitFor`) or run frames yourself through a `requestAnimationFrame` of your own; a close decides at once.
- **The native renderer under React Native's Jest preset.** A ref on a `View`, `Text` or `TextInput` reaches the preset's stand-in for the host element, which answers neither `getBoundingClientRect` nor `compareDocumentPosition`. Give the stand-ins both, and the layer's a rectangle, as above. A stand-in clips a control as a scroll view where it is reached from the control through `parentNode` and has `scrollTo`, `getBoundingClientRect` and the DOM's scroll measures.

### Every card an application declares

A card registers only while its control is drawn, so the registry cannot list every card. `tourCardsIn(folder, load)`, from `tour-core/cards`, finds them in the files that declare them, for an application's tests and tools:

```ts
import { cardsSeen, tourCardFaults } from 'tour-core'
import { tourCardsIn } from 'tour-core/cards'

const CARDS = tourCardsIn(path.join(__dirname, '../src'), require)
expect(tourCardFaults(CARDS)).toEqual([])
const everyCardSeen = cardsSeen(CARDS)
```

It finds every `*.tour.ts` under `folder`, at any depth, and answers every export of each, by the file's path and then the export's name. It loads each file with `load`, the caller's own `require`, so the file is turned from TypeScript as the caller's test runner or Node turns the rest of its code: Jest's `require` through its transform, Node's and Bun's by stripping the types. It throws, naming the file and the export, on any export that is not a card, and on finding no card at all, as under a folder named wrongly. It reads the file system, so it runs in Node and Bun alone, and an application's own code never imports it.

So a `*.tour.ts` holds cards and nothing else, and imports only types and tour-core: it is loaded on its own, outside the application's bundler. A card declared anywhere else is not found.

To check that every declared card is reachable, draw each page inside one registry of your own and assert each card `tourCardsIn` finds is registered: `createTourRegistry()`, `<TourRegistryProvider value={registry}>`, then `registry.items()`. To open pages as a user who has seen every card, hand the application `cardsSeen(tourCardsIn(…))` as the record.

The core also exports the model `Tour` is made of, for an application's own tests and tools: `dueCards` and `showingItem`, `decideTour`, `placeTourCard`, `isUnseen`, `isNewcomer`, `cardsSeen`, and `isTourCard`, which tells a card by its shape.

## Working on it

```sh
bun install
bun run check   # types, tests, lint, format, dist/ up to date, and the version
bun run build   # dist/, committed
```

The core imports React alone, the DOM renderer React DOM, and the native renderer React Native; lint holds each to it. The renderers are tested under happy-dom, the native one against a stand-in for React Native through Bun's module mock, which proves what the renderer does and not how React Native draws it; the App's own tests and a device prove that. The dist check loads the core and the DOM entry in Node, to catch an import missing its extension; Node cannot load React Native.

Dependabot opens pull requests weekly: minor and patch bumps a group at a time, development and production apart, and each major alone; and the GitHub Actions the workflow uses. React, React DOM, React Native and `@react-native/*` move by hand, with the App's React Native upgrade. A bump that changes what the compiler writes fails the dist check until `bun run build` is run and `dist/` committed on its branch. Its pull requests are merged by hand.

A pull request that changes `src/` sets its version in `package.json` and describes it in a section of `CHANGELOG.md`; CI tags the version, `v` and the number, when it reaches main. If that run did not tag it, start the workflow by hand on main (`gh workflow run ci.yml --ref main`), which tags a version not yet tagged and leaves a tagged one as it is. A tag is never moved.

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
- **In sight**: at least 44 points of the control can be seen across and 44 down (`TOUR_IN_SIGHT`), or all of it in a direction where it is smaller than that, by the application's measure of sight; short by less than a point still counts, since a browser can lose that much to rounding. A sliver at the window's edge is not enough. A control with no size is never in sight; a card that rings nothing is in sight while it is registered.
- **Due**: unseen, in sight, and its condition holds.
- **Ring**: what a card rings is always the whole control, even where part of it is out of sight. What is in sight decides only whether the card is due.
- **Page order**: the order the page draws the cards' elements, an element before everything inside it. A browser's element and React Native's (0.82 onwards) both say it, through `compareDocumentPosition`. A browser says it only within one tree, not across a shadow root's boundary, so a control drawn inside a shadow root takes whatever place among the page's other controls the browser chooses, which differs between browsers.
- **Look**: the application measuring the registered controls and deciding whether a card should show.
- **Tour**: the cards shown one after another, from the first due card until none is due.
- **Withdrawn**: a card showing that is no longer due, because its control has gone or gone out of sight or the record marks it seen, is taken down unmarked, and the next due card shows in its place, the tour's progress kept; if none is due, the tour ends. Showing a card marks nothing, so a card withdrawn as its control leaves sight shows again once its control is back.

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

The ref answers the way to unregister its element, which React calls as the element goes, so one ref may be on two elements at once. To put it on an element with another ref, hand the element to both from a function of your own. A function that answers nothing, `ref={(input) => { inputRef.current = input; cardRef(input) }}`, is handed `null` as the element goes, and so is the card's ref, which cannot tell from `null` which element went, so it lets go of each element no longer on the page. A function that answers a cleanup calls in it what the card's ref answered, since React calls the cleanup in place of handing the function `null`, and the card's ref would never hear that its element had gone:

```tsx
ref={(input) => {
  inputRef.current = input
  const unregister = cardRef(input)
  return () => {
    inputRef.current = null
    unregister?.()
  }
}}
```

A ref lets go once React has finished drawing, and not at all if it is handed its element again by then, so a function written anew at each drawing changes nothing in the registry as the page draws again. In a React view transition, React can hand refs back up to half a second after taking them away, so a card showing whose ref was let go through a cleanup in that time is withdrawn. A card that should not show while its control is drawn is made `null`, rather than its ref withheld: withheld by a function that answers nothing, the ref is handed `null` and keeps its element, which is still on the page.

Content React hides, in an `Activity` set hidden or a Suspense boundary showing its fallback again, stays on the page with no size, so a ref handed on by a function that answers nothing keeps its element while it is hidden. A control hidden so is out of sight, but a card that rings nothing is due while it is registered, so on content React may hide it takes its ref directly, or through a function that answers a cleanup. React hands the ref nothing as it removes content it had hidden, so the registry leaves out an element once it has left the page, and forgets it: content that a library takes off the page and puts back itself, outside React, loses its cards until React mounts it again.

Look at the page and decide what shows. A look finds the cards due, by a measure of sight made for it (see "Measuring what is in sight" below), and decides:

- **When to look**: every `TOUR_LOOK_MS` (a tenth of a second) while no card shows and `anyUnseen` says a registered card is unseen, because a control comes into sight as the user scrolls or a panel slides in, with nothing registering and the record unchanged; whenever `registry.subscribe` fires (once React has finished drawing, for every card, box and layer registered or gone) or the record changes, whether a card shows or not, so a card registered on a page whose cards were all seen still shows, and a card showing that the record now marks seen (on another device, say) is withdrawn; and when `showingRect` says the card showing has gone.
- **When not to look**: while the application shows a dialog, or anything else over the page, that its measure of sight does not see. A control hidden behind it would come due, and its card would show over the dialog. Neither `windowSight` nor `clipSight` sees what is drawn over the page, so with either, a control inside a dialog gets no card while the dialog shows.
- **When to decide**: at once, at every look. A card shows at the first look that finds it due, even while the page is moving, so the application moves the card with its control (see `showingRect` below).

```ts
import {
  anyUnseen,
  cardsSeen,
  clipSight,
  decideTour,
  dueCards,
  TOUR_LOOK_MS,
} from 'tour-core'
import type { TourEvent, TourShowing, TourSight } from 'tour-core'

let showing: TourShowing | null = null

// 'look' at every look; 'next' or 'skip' as Next or Skip is pressed.
const decide = (sight: TourSight, event: TourEvent) => {
  const due = dueCards(registry.items(), seen, sight)
  const decision = decideTour(
    showing,
    due.map(({ card }) => card),
    event
  )
  // decision.kind: 'stay'; 'show', with decision.showing; or 'end'.
  // decision.marks, but for 'stay': the cards to mark seen, cardsSeen(decision.marks)
}

decide(clipSight(windowSize, registry), 'look') // or another measure, made for this look
```

A look runs outside React, as the registry tells its listeners and on the look timer, so no error boundary catches what it throws: on the web the error reaches `window.onerror` and the page carries on, but in a React Native release build an error thrown there is fatal and closes the app, unless the application handles fatal errors itself. So catch round the look, and report the error your own way. The registry tells every listener, though one throws, and then throws the first error.

When Next or Skip is pressed, decide at once, by a measure made then: `decide(clipSight(windowSize, registry), 'next')`, or `'skip'`. Skip marks every due card seen, and only those: a card whose control is out of sight is not due, so Skip leaves it unseen, and it shows, as a tour of its own, once its control comes into sight (further down the page, say).

While a card shows, ask `showingRect(registry.items(), id, sight)` at every frame what it rings now, and move the card with it, since a card can show while the page is still moving: `null` for nothing, and `undefined` when its control has gone or gone out of sight. Make the measure afresh for each call, as for each look, since a box may have moved; and when it answers `undefined`, look with that same measure, so the look sees what `showingRect` saw and withdraws the card. `tourProgress` and `isLastCard` say what the card says of the tour, and `placeTourCard` where the card goes. Read a record from storage with `readTourSeen`, which keeps each sound entry and drops the rest.

Hold every card to the rules a compiler cannot check, in a test of the application's own:

```ts
expect(tourCardFaults(ALL_CARDS)).toEqual([])
```

## Measuring what is in sight

A control's own rectangle cannot say whether the user can see it. It may lie beyond the window's edge, be cut off by a box round it (a scroll view, or any box that cuts off what overflows it), be covered by something drawn over it, or be transparent. What an application can measure of these depends on its platform, so the application hands `dueCards` and `showingRect` its measure of sight, a `TourSight`: given a registered item and the whole rectangle its card rings, the part the user can see, or `null`.

- **`windowSight(screen)`**: the part inside the window, `screen` being the window's size, a `TourSize`: `{ width, height }`, or anything that answers them, such as a DOMRect. On the web, measure the window with an element of your own fixed to fill it, `position: fixed; inset: 0; visibility: hidden; pointer-events: none`, and hand `windowSight` its `getBoundingClientRect()`. Draw it straight into `document.body`, through a portal (`createPortal`): an element fixed inside one with a transform, a filter, `will-change: transform` or `contain: paint`, among other properties, fills that one instead of the window, so one drawn inside a page's animated container would measure the container. Give `body` none of those properties either. It fills the box a browser places the controls fixed to the window's edges in, so it reaches exactly as far as they do, wherever the browser puts them, as when a phone browser's toolbar slides away. `document.documentElement.clientWidth` and `clientHeight` are whole pixels, up to a pixel short of a control fixed to the window's right edge or foot at many zoom levels (which the rule's point of rounding allows for), and on a phone `clientHeight` stays at the height with the toolbar shown, so a bar fixed to the foot lies below it once the toolbar has gone. Not `window.visualViewport` either: a pinch-zoom moves it about, while the window starts at the page's top left. So while the user has zoomed in, a control they have zoomed away from can count as in sight. For an application where nothing but the window's edge hides a control.
- **`clipSight(screen, registry)`**: the part inside the window and inside every clipping box the application names that holds the control. For a platform that can measure a view but cannot say what is drawn on top of it, as React Native cannot. It sees nothing drawn over a control, so it suits an application that does not look while something is (see "When not to look" above). It measures the boxes as it is made, so make one for each look and for each call of `showingRect`.
- **An application's own**: a web page can ask the browser what is drawn on top at points across the control (`document.elementsFromPoint`), which sees covering and clipping alike with nothing named. It answers only elements the pointer can hit, so it never finds a control styled `pointer-events: none` or inside inert content (some libraries draw a disabled button so), and it sees through an overlay styled `pointer-events: none` to the control beneath; such a measure has to treat those on their own. It must pass over the tour's own layer, which is on top while a card shows. The measure is handed the item, so it can tell a card that rings what a function measures, which has no element of its own to find.

For `clipSight`, wrap each clipping box that holds a control with a card, and put the ref it hands you on the box's own element:

```tsx
import { TourClipBox } from 'tour-core'

;<TourClipBox>{(ref) => <ScrollView ref={ref}>{rows}</ScrollView>}</TourClipBox>
```

A list that hands its ref a component rather than an element, as React Native's `FlatList` does, puts the box's ref on its scroll view: `<FlatList ref={(list) => ref(list?.getNativeScrollRef() ?? null)} …>`. Handed a component, the box would throw at every look, since a component cannot say where it is.

An element that is a clipping box and also a control with a card takes both refs: `<ScrollView ref={(view) => { boxRef(view); cardRef(view) }}>`. A card registered on the box's own element that rings what a function measures, such as a part of a drawing the box pans, is cut off by the box like the box's content.

The box registers its element with the registry while it is drawn. It cuts off the controls drawn inside its element, wherever in React they declare their cards: a control that declares its card in the component that draws the box is cut off by it, and a menu's panel drawn through a portal outside the box's element is not. A box cuts off its content at its border box, so the few points of a control under its border, or under a classic scrollbar (a browser's on Windows and Linux), count as in sight. Boxes nest: a control is cut off by every box that holds it. A box does not see into a shadow root: a browser does not count a control drawn inside one as held by an element outside it, so no box outside the shadow root cuts it off. A box is asked whether it holds a control only when its rectangle does not already enclose what is in sight of the control, since only then can it cut anything off.

Content that a box does not cut off though its element holds it is a layer. In React Native, that is a `Modal`'s content, which it draws in a window of its own. A browser clips content by its containing block, not by the element that holds it, so on the web it is content whose containing block lies outside the box: an element in the top layer, such as a dialog opened with `showModal` or a popover; an element with `position: fixed`; and one with `position: absolute` whose nearest positioned ancestor lies outside the box. An element with `position: fixed` inside one with a transform, a filter or `contain: paint`, among other properties, takes that one as its containing block instead; where that lies inside the box, the box clips it, and it is not a layer. Wrap a layer in `TourLayer`:

```tsx
import { TourLayer } from 'tour-core'

;<Modal>
  <TourLayer>{(ref) => <View ref={ref}>{sheet}</View>}</TourLayer>
</Modal>
```

A box that holds the layer does not cut off what the layer holds; a box inside the layer still does. So content that one box holding it clips and another does not, such as an element with `position: absolute` whose positioned ancestor lies between two scroll boxes, is cut off by both if it is not named a layer and by neither if it is: draw it through a portal outside both boxes instead. A layer hides nothing beneath it: `clipSight` does not see what it covers, so while a dialog or a sheet hides the page, the application does not look. The tour's own layer, on top while a card shows, is not one to name.

## Working on it

```sh
bun install
bun run check   # types, tests, lint, format, dist/ up to date, and the version
bun run build   # dist/, committed
```

A pull request that changes `src/` sets its version in `package.json` and describes it in a section of `CHANGELOG.md`; CI tags the version, `v` and the number, when it reaches main. If that run did not tag it, start the workflow by hand on main (`gh workflow run ci.yml --ref main`), which tags a version not yet tagged and leaves a tagged one as it is. A tag is never moved.

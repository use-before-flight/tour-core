import type { TourCardSpec } from './tourSpec.js'

// WHAT THE TOUR DOES NEXT, given the card showing (if any) and the cards
// due now in page order. A TOUR is only the cards shown one after
// another, from the first due card until none is due; nothing declares
// it, and it is worked out again at every Next, so a control drawn in the
// meantime joins it and one that has gone leaves it.
//
//   - look: the conductor looked again. With no card showing, the first
//     due card shows. A card showing stays, and the progress with it,
//     while it is due. Once it is not (its control has gone, or gone out
//     of sight, or the record says it is seen), it is withdrawn, unmarked,
//     and the next due card shows, the progress kept; if none is due, the
//     tour ends.
//   - next: the card showing is marked seen and the first card still due
//     shows, or the tour ends.
//   - skip: every due card is marked seen, the one showing included, and
//     the tour ends. A card that is not due is untouched, and shows when
//     it becomes due.
//
// A card shows at the first look that finds it due, even while the page
// moves: the application moves the card with its control, and showing a
// card marks nothing, so a card withdrawn as its control leaves sight
// shows again once the control is back.

export type TourEvent = 'look' | 'next' | 'skip'

export type TourShowing = {
  readonly card: TourCardSpec
  // How many cards this tour showed before this one.
  readonly passed: number
  // This card and the cards due after it when it was shown, with those
  // passed: what the progress is counted out of.
  readonly count: number
}

export type TourDecision =
  | { readonly kind: 'stay' }
  | {
      readonly kind: 'show'
      readonly showing: TourShowing
      readonly marks: readonly TourCardSpec[]
    }
  | { readonly kind: 'end'; readonly marks: readonly TourCardSpec[] }

const STAY: TourDecision = { kind: 'stay' }

const showFirst = (
  due: readonly TourCardSpec[],
  passed: number,
  marks: readonly TourCardSpec[]
): TourDecision => {
  const [first] = due
  return first === undefined
    ? { kind: 'end', marks }
    : {
        kind: 'show',
        showing: { card: first, passed, count: passed + due.length },
        marks,
      }
}

export const decideTour = (
  showing: TourShowing | null,
  due: readonly TourCardSpec[],
  event: TourEvent
): TourDecision => {
  if (showing === null) {
    return event === 'look' && due.length > 0 ? showFirst(due, 0, []) : STAY
  }
  const id = showing.card.id
  if (event === 'look') {
    return due.some((card) => card.id === id)
      ? STAY
      : showFirst(due, showing.passed, [])
  }
  if (event === 'next') {
    return showFirst(
      due.filter((card) => card.id !== id),
      showing.passed + 1,
      [showing.card]
    )
  }
  return {
    kind: 'end',
    marks: [showing.card, ...due.filter((card) => card.id !== id)],
  }
}

// How far through the tour the card showing is, from just above 0 to 1:
// the cards shown so far, this one included, over those and the cards due
// after it.
export const tourProgress = (showing: TourShowing): number =>
  (showing.passed + 1) / showing.count

// The last card's Next ends the tour.
export const isLastCard = (showing: TourShowing): boolean =>
  showing.passed + 1 >= showing.count

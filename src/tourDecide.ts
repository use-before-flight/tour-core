import type { TourCardSpec } from './tourSpec.js'

// WHAT THE TOUR DOES NEXT, given where it is (a card showing, between
// cards, or no tour) and the cards due now in page order. A TOUR is only
// the cards shown one after another, from the first due card until none
// is due; nothing declares it, and it is worked out again at every Next,
// so a control drawn in the meantime joins it and one that has gone
// leaves it.
//
//   - look: the conductor looked again. With no tour, the first due card
//     shows. A card showing stays, and the progress with it, while it is
//     due. Once it is not (its control has gone, or gone out of sight, or
//     the record says it is seen), it is withdrawn, unmarked, and the
//     tour is between cards, its progress kept, if another card is due;
//     if none is, the tour ends. Between cards, the first due card shows,
//     or the tour ends if none is due.
//   - next: the card showing is marked seen and the first card still due
//     shows, or the tour ends.
//   - skip: every due card is marked seen, the one showing included, and
//     the tour ends. A card that is not due is untouched, and shows when
//     it becomes due.
//
// Withdrawing a card does not show the next, because a control the card
// held still leaves sight only because something moved, and what moved
// it is likely moving the next card's control too. The conductor decides
// a look with no card showing only once the first due card is still.

export type TourEvent = 'look' | 'next' | 'skip'

export type TourShowing = {
  readonly card: TourCardSpec
  // How many cards this tour showed before this one.
  readonly passed: number
  // This card and the cards due after it when it was shown, with those
  // passed: what the progress is counted out of.
  readonly count: number
}

// A TOUR BETWEEN CARDS: its card was withdrawn, and the next waits until
// it is still. How many cards the tour has shown.
export type TourBetween = { readonly passed: number }

export type TourDecision =
  | { readonly kind: 'stay' }
  | {
      readonly kind: 'show'
      readonly showing: TourShowing
      readonly marks: readonly TourCardSpec[]
    }
  | {
      readonly kind: 'withdraw'
      readonly between: TourBetween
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
  tour: TourShowing | TourBetween | null,
  due: readonly TourCardSpec[],
  event: TourEvent
): TourDecision => {
  if (tour === null || !('card' in tour)) {
    if (event !== 'look') return STAY
    if (tour !== null) return showFirst(due, tour.passed, [])
    return due.length > 0 ? showFirst(due, 0, []) : STAY
  }
  const id = tour.card.id
  if (event === 'look') {
    if (due.some((card) => card.id === id)) return STAY
    return due.length > 0
      ? { kind: 'withdraw', between: { passed: tour.passed }, marks: [] }
      : { kind: 'end', marks: [] }
  }
  if (event === 'next') {
    return showFirst(
      due.filter((card) => card.id !== id),
      tour.passed + 1,
      [tour.card]
    )
  }
  return {
    kind: 'end',
    marks: [tour.card, ...due.filter((card) => card.id !== id)],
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

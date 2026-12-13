import type { TourCardSpec } from './tourSpec.js'

// WHAT THE TOUR DOES NEXT, given the card showing (if any) and the cards
// due now in page order. A TOUR is only the cards shown one after
// another, from the first due card until none is due; nothing declares
// it, and it is worked out again at every close, so a control drawn in
// the meantime joins it and one that has gone leaves it.
//
//   - look: the conductor looked again. With no card showing, the first
//     due card shows. A card showing stays while it is due. Once it is
//     not (its control has gone, or the record says it is seen), it is
//     withdrawn, unmarked, and the next due card shows; if none is due,
//     the tour ends.
//   - close: the card's close button. The card showing is marked seen and
//     the first card still due shows, or the tour ends.
//
// Only the card showing is ever marked, so a card is never marked seen
// for a user who has not seen it. Showing a card marks nothing, so a card
// withdrawn as its control goes shows again once the control is drawn
// again.

export type TourEvent = 'look' | 'close'

export type TourShowing = {
  readonly card: TourCardSpec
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
  marks: readonly TourCardSpec[]
): TourDecision => {
  const [first] = due
  return first === undefined
    ? { kind: 'end', marks }
    : { kind: 'show', showing: { card: first }, marks }
}

export const decideTour = (
  showing: TourShowing | null,
  due: readonly TourCardSpec[],
  event: TourEvent
): TourDecision => {
  if (showing === null) {
    return event === 'look' && due.length > 0 ? showFirst(due, []) : STAY
  }
  const id = showing.card.id
  if (event === 'look') {
    return due.some((card) => card.id === id) ? STAY : showFirst(due, [])
  }
  return showFirst(
    due.filter((card) => card.id !== id),
    [showing.card]
  )
}

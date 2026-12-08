import type { DueCard } from './tourDue.js'
import type { TourRect } from './tourRegistry.js'

// WHEN A CONDUCTOR LOOKS, AND WHEN IT SHOWS. A control comes into sight
// as the user scrolls, or as a panel slides in, with nothing registering
// and the record unchanged, so a conductor looks on a timer while any
// registered card is unseen (`anyUnseen`) or the tour is between cards.
// And it shows the first due card only once its control has stood still,
// so no card appears while the page is still moving.

// How often a conductor looks while no card shows and a card is unseen,
// or the tour is between cards.
export const TOUR_LOOK_MS = 100

// How long the first due card's control stands still before it shows.
export const TOUR_STILL_MS = 200

// How long the first due card's control keeps moving before stillness
// warns that no card shows. While the first due card's control never
// stands still, no card shows, those after it included: a card shown on
// it would ring a moving target, and the control could pass over another
// card's control. The warning lets a developer see why.
export const TOUR_RESTLESS_MS = 5000

// The build names no platform's library, so it declares the one thing it
// uses of the console, which every platform it runs on has.
declare const console: { warn(message: string): void }

// Within a point, compared with where the control stood when it last
// moved: a move of less than a point is not a move, wherever the control
// sits against a half point, and a slow drift still adds up to one.
const sameRect = (a: TourRect | null, b: TourRect | null): boolean =>
  a === null || b === null
    ? a === b
    : Math.abs(a.left - b.left) < 1 &&
      Math.abs(a.top - b.top) < 1 &&
      Math.abs(a.width - b.width) < 1 &&
      Math.abs(a.height - b.height) < 1

// A copy of the four numbers, because a measure may hand back one object
// that it moves in place, which compared with itself never moves.
const copyOf = (rect: TourRect | null): TourRect | null =>
  rect === null
    ? null
    : { left: rect.left, top: rect.top, width: rect.width, height: rect.height }

// STILL: the first due card has rung the same rectangle, to within a
// point, for TOUR_STILL_MS, at looks no further apart than that. A
// conductor makes one and asks it at every look, with the cards due and
// the time. It starts again whenever the first due card or its rectangle
// changes, and after a pause in looking longer than TOUR_STILL_MS, since
// nothing watched the control through it. A card that rings nothing is
// still for as long as it stays first.
export const createTourStillness = () => {
  let first: {
    readonly id: string
    readonly rect: TourRect | null
    // When the control last moved.
    readonly since: number
    // When this card came first, and whether stillness has warned since.
    readonly from: number
    readonly warned: boolean
  } | null = null
  let last = -Infinity
  return (due: readonly DueCard[], now: number): boolean => {
    const [card] = due
    const paused = now - last > TOUR_STILL_MS
    last = now
    if (card === undefined) {
      first = null
      return false
    }
    const { id } = card.card
    if (first === null || first.id !== id || paused) {
      const rect = copyOf(card.rect)
      first = { id, rect, since: now, from: now, warned: false }
    } else if (!sameRect(first.rect, card.rect)) {
      first = { ...first, rect: copyOf(card.rect), since: now }
    }
    if (now - first.since >= TOUR_STILL_MS) return true
    if (!first.warned && now - first.from >= TOUR_RESTLESS_MS) {
      first = { ...first, warned: true }
      console.warn(
        `tour-core: no card shows, because card "${id}" is the first due and its control has kept moving for ${TOUR_RESTLESS_MS} ms. A card shows only once the first due card's control has stood still for ${TOUR_STILL_MS} ms.`
      )
    }
    return false
  }
}

export type TourStillness = ReturnType<typeof createTourStillness>

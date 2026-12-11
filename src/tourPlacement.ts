import type { TourRect } from './tourRegistry.js'

// WHERE THE CARD GOES, from where it is going to be drawn, the screen's
// size and the card's own, so it can be placed before it is painted:
//   - ringing nothing: the middle of the screen;
//   - with a rectangle to keep clear of (a menu the card explains a row
//     of): beside it, to its left if there is room and else to its right,
//     level with the ring, so the card covers none of it;
//   - otherwise: below the ring if all of the card fits there, else above
//     it, centred on it either way and kept on the screen;
//   - where it fits on neither, as round a panel or an edge that runs the
//     height of the screen, beside the ring, to its left if there is room
//     and else to its right, level with it and kept on the screen: near
//     what it explains, and over none of what the user may use while the
//     card shows;
//   - in the middle of the screen with no room on either side, as round
//     something nearly as wide as the screen, or round a ring wholly past
//     the screen's top or foot, which has no side level with it.

export type TourSize = { readonly width: number; readonly height: number }

export type TourPlacement = { readonly left: number; readonly top: number }

// Between a card and what it rings.
export const TOUR_CARD_GAP = 12

// How far the ring stands clear of its control on every side, inside the
// card's gap.
export const TOUR_RING_GROWTH = 4

// Clear of the screen's edges, so a card never touches them.
export const TOUR_SCREEN_EDGE = 8

const centred = (card: TourSize, screen: TourSize): TourPlacement => ({
  left: Math.max(TOUR_SCREEN_EDGE, (screen.width - card.width) / 2),
  top: Math.max(TOUR_SCREEN_EDGE, (screen.height - card.height) / 2),
})

const clamp = (value: number, low: number, high: number): number =>
  Math.max(low, Math.min(value, high))

// Whether a card at this top lies wholly on the screen, top to bottom. A
// ring past the screen's top or foot, as one carried off by a pan can be,
// has no side the card can stand on, and the card stands in the middle.
const onScreen = (top: number, card: TourSize, screen: TourSize): boolean =>
  top >= TOUR_SCREEN_EDGE &&
  top + card.height <= screen.height - TOUR_SCREEN_EDGE

const beside = (
  clear: TourRect,
  ring: TourRect,
  card: TourSize,
  screen: TourSize
): TourPlacement | null => {
  const top = clamp(
    ring.top + ring.height / 2 - card.height / 2,
    TOUR_SCREEN_EDGE,
    screen.height - card.height - TOUR_SCREEN_EDGE
  )
  const left = clear.left - TOUR_CARD_GAP - card.width
  if (left >= TOUR_SCREEN_EDGE) return { left, top }
  const right = clear.left + clear.width + TOUR_CARD_GAP
  if (right + card.width <= screen.width - TOUR_SCREEN_EDGE) {
    return { left: right, top }
  }
  return null
}

export const placeTourCard = ({
  ring,
  card,
  screen,
  keepClear = null,
}: {
  ring: TourRect | null
  card: TourSize
  screen: TourSize
  keepClear?: TourRect | null
}): TourPlacement => {
  if (ring === null) return centred(card, screen)
  if (keepClear !== null) {
    const placed = beside(keepClear, ring, card, screen)
    if (placed !== null) return placed
  }
  const left = clamp(
    ring.left + ring.width / 2 - card.width / 2,
    TOUR_SCREEN_EDGE,
    screen.width - card.width - TOUR_SCREEN_EDGE
  )
  const below = ring.top + ring.height + TOUR_CARD_GAP
  if (onScreen(below, card, screen)) return { left, top: below }
  const above = ring.top - TOUR_CARD_GAP - card.height
  if (onScreen(above, card, screen)) return { left, top: above }
  const level = ring.top < screen.height && ring.top + ring.height > 0
  return (
    (level ? beside(ring, ring, card, screen) : null) ?? centred(card, screen)
  )
}

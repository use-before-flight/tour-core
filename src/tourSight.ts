import type { TourSize } from './tourPlacement.js'
import type { TourItem, TourRect } from './tourRegistry.js'

// WHAT THE USER CAN SEE OF A CONTROL. A control's own rectangle cannot
// say: it may lie beyond the window's edge, be cut off by a box round it,
// be covered by something drawn over it, or be transparent, and what an
// application can measure of these depends on its platform. A browser can
// say what is drawn on top at a point, of the elements the pointer can
// hit, so not one styled pointer-events: none or inside inert content;
// React Native can measure a view and nothing drawn over it. So the
// application hands in its MEASURE OF SIGHT: given a registered item and
// the rectangle its card rings, the part of that rectangle the user can
// see, or null for none.
//
// The part in sight decides only whether the card is due. The card still
// rings the whole rectangle, so a ring may run past the window's edge.
export type TourSight = (item: TourItem, rect: TourRect) => TourRect | null

// How much of a control must be in sight, in points (CSS pixels on the
// web), across and down: the smallest touch target Apple recommends. A
// sliver along the window's edge is not enough to start a card whose
// ring the user cannot see.
export const TOUR_IN_SIGHT = 44

// What measuring can lose. A browser's usual measures of its window, the
// root element's client size and the window's inner size, are whole
// pixels, while it places elements at fractions of one, so a control flush
// with the window's right edge or foot can reach up to a pixel past it; and
// finding a part by taking one edge from another loses a hair more. So a
// part counts while it falls short by less than a point, and 43 points of
// a large control still do not.
const ROUNDING = 1

// A control with neither width nor height (a browser's element that is
// not displayed) is never in sight.
export const hasSize = (rect: TourRect): boolean =>
  rect.width > 0 || rect.height > 0

// IN SIGHT: at least 44 points of it across and 44 down, or all of it in
// a direction where it is smaller.
export const isInSight = (rect: TourRect, part: TourRect | null): boolean =>
  part !== null &&
  hasSize(rect) &&
  part.width + ROUNDING > Math.min(TOUR_IN_SIGHT, rect.width) &&
  part.height + ROUNDING > Math.min(TOUR_IN_SIGHT, rect.height)

// The stretch two spans share, each holding its start and not its end,
// as `overlap` has it.
const shared = (
  aStart: number,
  aLength: number,
  bStart: number,
  bLength: number
): { readonly start: number; readonly length: number } | null => {
  const start = Math.max(aStart, bStart)
  const end = Math.min(aStart + aLength, bStart + bLength)
  if (start < end) return { start, length: end - start }
  // Spans that only touch share nothing; but a span with no length, a
  // point, is shared with a span that holds it.
  const point =
    start === end &&
    ((aLength === 0 && start < bStart + bLength) ||
      (bLength === 0 && start < aStart + aLength))
  return point ? { start, length: 0 } : null
}

// Where two rectangles overlap; null where they do not. Each holds its
// left and top edges and not its right and bottom, so two that only touch
// do not overlap, and a control lying against the window's right edge or
// foot is outside it. A rectangle with no width, or no height, is a line,
// which holds the one edge it has.
export const overlap = (a: TourRect, b: TourRect): TourRect | null => {
  const across = shared(a.left, a.width, b.left, b.width)
  const down = shared(a.top, a.height, b.top, b.height)
  if (across === null || down === null) return null
  return {
    left: across.start,
    top: down.start,
    width: across.length,
    height: down.length,
  }
}

// Whether a span holds all of another, as `overlap` has it.
export const enclosesSpan = (
  start: number,
  length: number,
  partStart: number,
  partLength: number
): boolean =>
  partStart >= start &&
  partStart + partLength <= start + length &&
  partStart < start + length

// THE PART INSIDE THE WINDOW, the simplest measure: for an application
// where nothing but the window's edge hides a control, and the start of
// one that measures more. `screen` is the window's size: the whole
// screen, unless the application has a window of its own on it. On the
// web, the box an element fixed to fill the window fills, which is where
// a browser places the controls fixed to the window's edges, as a phone
// browser's toolbar slides away too; the root element's client size is
// whole pixels, and on a phone stays at the height with the toolbar
// shown. Not the visual viewport, which a pinch-zoom moves about, while
// this window starts at the page's top left.
//
// Its width and height are read by name, because a DOMRect and the
// screen answer them through getters, which a spread does not copy, and
// an object's own left or top is no part of a size.
export const windowSight =
  (screen: TourSize): TourSight =>
  (_item, rect) =>
    overlap(rect, {
      left: 0,
      top: 0,
      width: screen.width,
      height: screen.height,
    })

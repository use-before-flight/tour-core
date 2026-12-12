import { TOUR_CARD_GAP } from '../tourPlacement.js'
import type { TourElement, TourRect } from '../tourRegistry.js'
import { holdersInBrowser, isElement } from './clipsInBrowser.js'

// An overflow a user can scroll. A box that hides its overflow is scrolled
// by script alone, as a carousel pages its slides, and is left as it is: a
// control it hides waits for the user to bring it in.
const USER_SCROLLS = /\b(?:auto|scroll|overlay)\b/

// The viewport takes the root's overflow, or the body's where the root's is
// visible, and a user scrolls it unless it is hidden.
const HIDDEN = /\b(?:hidden|clip)\b/

// A length the browser computed, in pixels, or a percentage of `whole`;
// none where it computed none, as for `auto`.
const pixels = (length: string, whole = 0): number => {
  const value = parseFloat(length)
  if (!Number.isFinite(value)) return 0
  return length.trim().endsWith('%') ? (value * whole) / 100 : value
}

// How far a box can scroll along one axis, and where it is; a box scrolled
// right to left counts from its right edge, so its offsets run below 0.
type Track = {
  readonly at: number
  readonly low: number
  readonly high: number
}

type Scroller = {
  // Where its content shows, less its scroll padding, in the window's
  // coordinates.
  readonly port: TourRect
  // Null for an axis the user cannot scroll it along, or with nowhere to go.
  readonly across: Track | null
  readonly down: Track | null
  readonly scrollBy: (left: number, top: number) => void
}

const track = (
  scrolls: boolean,
  at: number,
  room: number,
  backwards: boolean
): Track | null =>
  scrolls && room > 1
    ? { at, low: backwards ? -room : 0, high: backwards ? 0 : room }
    : null

const padded = (port: TourRect, style: CSSStyleDeclaration): TourRect => {
  const side = (name: string, whole: number) =>
    pixels(style.getPropertyValue(`scroll-padding-${name}`), whole)
  const top = side('top', port.height)
  const left = side('left', port.width)
  return {
    left: port.left + left,
    top: port.top + top,
    width: port.width - left - side('right', port.width),
    height: port.height - top - side('bottom', port.height),
  }
}

const boxScroller = (
  node: Element,
  style: CSSStyleDeclaration,
  behavior: ScrollBehavior
): Scroller => {
  const rect = node.getBoundingClientRect()
  const backwards = style.direction === 'rtl'
  return {
    port: padded(
      {
        left: rect.left + node.clientLeft,
        top: rect.top + node.clientTop,
        width: node.clientWidth,
        height: node.clientHeight,
      },
      style
    ),
    across: track(
      USER_SCROLLS.test(style.overflowX),
      node.scrollLeft,
      node.scrollWidth - node.clientWidth,
      backwards
    ),
    down: track(
      USER_SCROLLS.test(style.overflowY),
      node.scrollTop,
      node.scrollHeight - node.clientHeight,
      false
    ),
    scrollBy: (left, top) => node.scrollBy({ left, top, behavior }),
  }
}

const windowScroller = (
  page: Document,
  view: Window,
  behavior: ScrollBehavior
): Scroller => {
  const root = page.documentElement
  const scrolling = page.scrollingElement ?? root
  const own = view.getComputedStyle(root)
  const body = page.body === null ? null : view.getComputedStyle(page.body)
  const overflow = (axis: 'overflowX' | 'overflowY'): string =>
    own[axis] === '' || own[axis] === 'visible'
      ? (body?.[axis] ?? '')
      : own[axis]
  return {
    port: padded(
      { left: 0, top: 0, width: root.clientWidth, height: root.clientHeight },
      own
    ),
    across: track(
      !HIDDEN.test(overflow('overflowX')),
      view.scrollX,
      scrolling.scrollWidth - root.clientWidth,
      own.direction === 'rtl'
    ),
    down: track(
      !HIDDEN.test(overflow('overflowY')),
      view.scrollY,
      scrolling.scrollHeight - root.clientHeight,
      false
    ),
    scrollBy: (left, top) => view.scrollBy({ left, top, behavior }),
  }
}

// How far to scroll a box along one axis so a span comes into view with
// its margins to spare: not at all while it is in view so, nor while,
// longer than the box with its margins, its start lies in the box;
// otherwise by as little as brings it in, or its start, if it is longer.
const shift = (
  start: number,
  length: number,
  before: number,
  after: number,
  boxStart: number,
  boxLength: number
): number => {
  const from = start - before
  const to = start + length + after
  const boxEnd = boxStart + boxLength
  if (to - from > boxLength) {
    return start >= boxStart && start < boxEnd ? 0 : from - boxStart
  }
  if (from < boxStart) return from - boxStart
  return to > boxEnd ? to - boxEnd : 0
}

const move = (on: Track | null, wanted: number): number =>
  on === null ? 0 : Math.max(on.low, Math.min(on.at + wanted, on.high)) - on.at

// A BROWSER'S CONTROL SCROLLED INTO VIEW, as far as a user could scroll it
// there, by every box that holds it that a user can scroll, the innermost
// first, and then the window, each by as little as brings it in with the
// card's gap to spare: on each side, the larger of the gap and the
// control's own scroll margin, which an application sets where what a user
// takes hold of reaches past the control's box. A control longer than a
// box is not scrolled while its start is in view, and otherwise its start
// is brought in. Each scroll moves the control within the boxes round it,
// so what it rings is moved by as much before the next is asked, as an
// animated scroll has not yet moved it. Animated unless the user has asked
// for less motion; a browser that cannot scroll a box, such as a test's
// DOM, leaves it.
export const revealInBrowser = (element: TourElement): void => {
  if (!isElement(element)) return
  const page = element.ownerDocument
  const view = page.defaultView
  if (view === null) return
  const still =
    view.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  const behavior: ScrollBehavior = still ? 'instant' : 'smooth'
  const own = view.getComputedStyle(element)
  const margin = (side: string) =>
    Math.max(
      TOUR_CARD_GAP,
      pixels(own.getPropertyValue(`scroll-margin-${side}`))
    )
  const { boxes, fixed } = holdersInBrowser(element, view)
  // Each box round the control holds it; only those a user can scroll are
  // measured.
  const scrollers = boxes
    .filter(
      ({ node, style }) =>
        typeof node.scrollBy === 'function' &&
        (USER_SCROLLS.test(style.overflowX) ||
          USER_SCROLLS.test(style.overflowY))
    )
    .map(({ node, style }) => boxScroller(node, style, behavior))
  if (!fixed && typeof view.scrollBy === 'function') {
    scrollers.push(windowScroller(page, view, behavior))
  }
  const measured = element.getBoundingClientRect()
  let rect: TourRect = {
    left: measured.left,
    top: measured.top,
    width: measured.width,
    height: measured.height,
  }
  for (const { port, across, down, scrollBy } of scrollers) {
    const dx = move(
      across,
      shift(
        rect.left,
        rect.width,
        margin('left'),
        margin('right'),
        port.left,
        port.width
      )
    )
    const dy = move(
      down,
      shift(
        rect.top,
        rect.height,
        margin('top'),
        margin('bottom'),
        port.top,
        port.height
      )
    )
    if (dx === 0 && dy === 0) continue
    scrollBy(dx, dy)
    rect = { ...rect, left: rect.left - dx, top: rect.top - dy }
  }
}

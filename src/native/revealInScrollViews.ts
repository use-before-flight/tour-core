import type { ScrollViewImperativeMethods } from 'react-native'
import { TOUR_CARD_GAP } from '../tourPlacement.js'
import type { TourElement, TourRect } from '../tourRegistry.js'
import type { TourBox } from '../tour/tourProps.js'

// React Native has no `scrollIntoView`, and a host element has no way to
// scroll itself; but a ScrollView, and so every list, adds its `scrollTo`
// to its own host element, the very object an element's `parentNode`
// answers, and its host element answers the DOM's scroll measures. So
// walking up from the control finds each scroll view that holds it, with
// nothing named to the tour.
const MEASURES = [
  'scrollTop',
  'scrollLeft',
  'scrollHeight',
  'scrollWidth',
  'clientHeight',
  'clientWidth',
] as const

type ScrollViewElement = Pick<ScrollViewImperativeMethods, 'scrollTo'> & {
  readonly [Measure in (typeof MEASURES)[number]]: number
} & TourBox

const isScrollView = (node: object): node is ScrollViewElement =>
  'scrollTo' in node &&
  typeof node.scrollTo === 'function' &&
  'getBoundingClientRect' in node &&
  typeof node.getBoundingClientRect === 'function' &&
  MEASURES.every((measure) => typeof Reflect.get(node, measure) === 'number')

const parentOf = (node: object): object | null => {
  const parent: unknown = 'parentNode' in node ? node.parentNode : null
  return typeof parent === 'object' ? parent : null
}

// THE SCROLL VIEWS THAT HOLD AN ELEMENT, the innermost first. They are the
// only boxes that clip it React Native can tell: a plain view's overflow is
// a style it does not report, and a scroll view always clips.
export const scrollViewsHolding = (
  element: TourElement
): readonly ScrollViewElement[] => {
  const found: ScrollViewElement[] = []
  for (let node = parentOf(element); node !== null; node = parentOf(node)) {
    if (isScrollView(node)) found.push(node)
  }
  return found
}

// How far to scroll a box so that a span inside it comes into view with
// the card's gap to spare: not at all while it lies within the box, or,
// longer than the box, while its start does; otherwise as little as
// brings it in, or its start, if it is longer than the box.
const shift = (
  start: number,
  length: number,
  boxStart: number,
  boxLength: number
): number => {
  const end = start + length
  const boxEnd = boxStart + boxLength
  const fits = length + 2 * TOUR_CARD_GAP <= boxLength
  if (start >= boxStart && (end <= boxEnd || (!fits && start < boxEnd))) {
    return 0
  }
  return start < boxStart || !fits
    ? start - boxStart - TOUR_CARD_GAP
    : end - boxEnd + TOUR_CARD_GAP
}

// Where a scroll view goes along one axis: no further than its content
// goes. A content inset, as under a large title, rests it below 0, so it
// may stay as far below 0 as it already is, and one already past its
// content's end may stay there.
const moved = (at: number, by: number, most: number): number =>
  Math.max(Math.min(0, at), Math.min(at + by, Math.max(most, at)))

// THE CONTROL SCROLLED INTO VIEW, animated, by every scroll view that holds
// it, the innermost first. Each one's scroll moves the control within the
// ones round it, so what it rings is moved by as much before the next is
// asked. A DOMRect answers through getters, so it is copied by name.
export const revealInScrollViews = (element: TourElement): void => {
  const measured = element.getBoundingClientRect()
  let rect: TourRect = {
    left: measured.left,
    top: measured.top,
    width: measured.width,
    height: measured.height,
  }
  for (const node of scrollViewsHolding(element)) {
    const across = node.scrollWidth - node.clientWidth
    const down = node.scrollHeight - node.clientHeight
    if (across <= 1 && down <= 1) continue
    const box = node.getBoundingClientRect()
    const x =
      across > 1
        ? moved(
            node.scrollLeft,
            shift(rect.left, rect.width, box.left, box.width),
            across
          )
        : node.scrollLeft
    const y =
      down > 1
        ? moved(
            node.scrollTop,
            shift(rect.top, rect.height, box.top, box.height),
            down
          )
        : node.scrollTop
    const dx = x - node.scrollLeft
    const dy = y - node.scrollTop
    if (dx === 0 && dy === 0) continue
    node.scrollTo({ x, y, animated: true })
    rect = { ...rect, left: rect.left - dx, top: rect.top - dy }
  }
}

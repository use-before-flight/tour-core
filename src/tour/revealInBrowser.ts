import { TOUR_CARD_GAP } from '../tourPlacement.js'
import type { TourElement } from '../tourRegistry.js'
import { isElement } from './clipsInBrowser.js'

const isRevealable = (
  element: TourElement
): element is TourElement & Element & ElementCSSInlineStyle =>
  isElement(element) &&
  'style' in element &&
  typeof element.style === 'object' &&
  element.style !== null

const MARGINS = ['top', 'right', 'bottom', 'left'].map(
  (side) => `scroll-margin-${side}`
)

// A length the browser computed, in pixels; none where it computed none.
const pixels = (length: string | undefined): number => {
  const value = parseFloat(length ?? '')
  return Number.isFinite(value) ? value : 0
}

// A BROWSER'S ELEMENT SCROLLS ITSELF INTO VIEW, through every box that
// holds it, by as little as brings it in with the card's gap to spare, and
// not at all if it is in view with the gap. The browser scrolls to the
// element's box grown by its scroll margin, and settles where to as it is
// asked, so for that call alone each side's margin is the larger of the gap
// and the element's own, which an application sets where what a user takes
// hold of reaches past the element's box; and then the element's own is
// put back. The computed margins are read before any is set, as the
// browser's answer follows the style. The browser's own animation, unless
// the user has asked for less motion.
export const revealInBrowser = (element: TourElement): void => {
  if (!isRevealable(element)) return
  const still =
    globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  const { style } = element
  const computed = element.ownerDocument.defaultView?.getComputedStyle(element)
  const own = MARGINS.map((name) => ({
    name,
    value: style.getPropertyValue(name),
    priority: style.getPropertyPriority(name),
    reach: Math.max(TOUR_CARD_GAP, pixels(computed?.getPropertyValue(name))),
  }))
  for (const { name, reach } of own) style.setProperty(name, `${reach}px`)
  try {
    element.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: still ? 'auto' : 'smooth',
    })
  } finally {
    for (const { name, value, priority } of own) {
      if (value === '') style.removeProperty(name)
      else style.setProperty(name, value, priority)
    }
  }
}

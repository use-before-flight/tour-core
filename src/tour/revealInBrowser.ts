import { TOUR_CARD_GAP } from '../tourPlacement.js'
import type { TourElement } from '../tourRegistry.js'

type Revealable = {
  readonly style: Pick<
    CSSStyleDeclaration,
    | 'getPropertyValue'
    | 'getPropertyPriority'
    | 'setProperty'
    | 'removeProperty'
  >
  scrollIntoView(options: {
    readonly block: 'nearest'
    readonly inline: 'nearest'
    readonly behavior: 'auto' | 'smooth'
  }): void
}

const isRevealable = (element: object): element is Revealable =>
  'scrollIntoView' in element &&
  typeof element.scrollIntoView === 'function' &&
  'style' in element &&
  typeof element.style === 'object' &&
  element.style !== null

const MARGINS = ['top', 'right', 'bottom', 'left'].map(
  (side) => `scroll-margin-${side}`
)

// A BROWSER'S ELEMENT SCROLLS ITSELF INTO VIEW, through every box that
// holds it, by as little as brings it in with the card's gap to spare, and
// not at all if it is in view with the gap. The browser scrolls to the
// element's box grown by its scroll margin, and settles where to as it is
// asked, so the margin is the gap for that call alone, and the element's
// own is put back. The browser's own animation, unless the user has asked
// for less motion.
export const revealInBrowser = (element: TourElement): void => {
  if (!isRevealable(element)) return
  const still =
    globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  const { style } = element
  const own = MARGINS.map((name) => ({
    name,
    value: style.getPropertyValue(name),
    priority: style.getPropertyPriority(name),
  }))
  for (const name of MARGINS) style.setProperty(name, `${TOUR_CARD_GAP}px`)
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

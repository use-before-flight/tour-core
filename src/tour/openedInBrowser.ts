import type { TourElement } from '../tourRegistry.js'
import { isElement } from './clipsInBrowser.js'
import type { TourBox } from './tourProps.js'

// WHAT A CONTROL HAS OPEN IN A BROWSER, as the page's own accessibility
// markup says: an expanded control names what it opened in `aria-controls`,
// as a picker names its list. Only the control's own attributes are read,
// never its descendants', since a card may ring a large part of the page
// and this is asked at every frame. An id names an element in the
// control's own tree: a shadow root's, where the control lies in one.
export const openedInBrowser = (element: TourElement): readonly TourBox[] => {
  if (!isElement(element) || element.getAttribute('aria-expanded') !== 'true') {
    return []
  }
  const root = element.getRootNode()
  const tree: NonElementParentNode =
    typeof ShadowRoot === 'function' && root instanceof ShadowRoot
      ? root
      : element.ownerDocument
  return (element.getAttribute('aria-controls') ?? '')
    .split(/\s+/)
    .flatMap((id) => {
      const opened = id === '' ? null : tree.getElementById(id)
      return opened === null ? [] : [opened]
    })
}

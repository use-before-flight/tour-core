import type { TourElement } from '../tourRegistry.js'
import type { TourBox } from './tourProps.js'

// A computed overflow, of one axis or of both, that hides what lies outside
// the box. A test's DOM that computes no overflow answers nothing.
const CLIPS = /\b(?:hidden|clip|scroll|auto|overlay)\b/

const clips = (overflow: string): boolean => CLIPS.test(overflow)

export const isElement = (node: unknown): node is Element =>
  typeof Element === 'function' && node instanceof Element

// The element's parent, or, out of a shadow root, the element it hangs on.
const parentOf = (node: Element): Element | null => {
  if (node.parentElement !== null) return node.parentElement
  const root = node.parentNode
  return root !== null && 'host' in root && isElement(root.host)
    ? root.host
    : null
}

// THE BOXES THAT CLIP AN ELEMENT IN A BROWSER: each box round it whose
// overflow is not visible, up to the document's body, whose overflow is the
// window's, and the layer stands for the window. A box clips only what it
// holds as a containing block: an element drawn absolute escapes every box
// round it up to the first one positioned, and one drawn fixed escapes them
// all. Counting a box that does not clip would hide a card for good and
// hold the tour, so a box is left out where that is in doubt.
export const clipsInBrowser = (element: TourElement): readonly TourBox[] => {
  if (!isElement(element)) return []
  const page = element.ownerDocument
  const view = page.defaultView
  if (view === null) return []
  const boxes: Element[] = []
  let position = view.getComputedStyle(element).position
  for (
    let node = parentOf(element);
    node !== null && node !== page.body && node !== page.documentElement;
    node = parentOf(node)
  ) {
    if (position === 'fixed') break
    const style = view.getComputedStyle(node)
    // Drawn as its children alone, it has no box to clip with or hold by.
    if (style.display === 'contents') continue
    const positioned = style.position !== '' && style.position !== 'static'
    if (position === 'absolute' && !positioned) continue
    if ([style.overflow, style.overflowX, style.overflowY].some(clips)) {
      boxes.push(node)
    }
    position = style.position
  }
  return boxes
}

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

export type BrowserHolder = {
  readonly node: Element
  readonly style: CSSStyleDeclaration
}

// The window takes the body's overflow, and stands for it, where the
// root's overflow is visible; otherwise the body is a box like any other,
// as on a page whose body scrolls inside a root that hides its own.
const bodyIsBox = (page: Document, view: Window): boolean => {
  const { overflowX, overflowY } = view.getComputedStyle(page.documentElement)
  return [overflowX, overflowY].some(
    (overflow) => overflow !== '' && overflow !== 'visible'
  )
}

const isSet = (value: string): boolean => value !== '' && value !== 'none'

const CONTAINED = /\b(?:layout|paint|strict|content)\b/
const BECOMES_HOLDER =
  /\b(?:transform|translate|rotate|scale|perspective|filter|backdrop-filter)\b/

// A box that holds what is drawn fixed in it, as well as what is drawn
// absolute: one transformed, given perspective, filtered, or contained in
// layout or paint, or one that will be. Other styles may make a box a
// holder too; a box counted that does not hold the control would hide its
// card for good, so where that is in doubt the box is left out.
const holdsFixed = (style: CSSStyleDeclaration): boolean =>
  [
    style.transform,
    style.translate,
    style.rotate,
    style.scale,
    style.perspective,
    style.filter,
    style.backdropFilter,
  ].some(isSet) ||
  CONTAINED.test(style.contain) ||
  BECOMES_HOLDER.test(style.willChange)

// THE BOXES THAT HOLD AN ELEMENT IN A BROWSER, the innermost first, each
// with its computed style: each box round it up to the document's root
// that holds it as a containing block, the body among them only where it
// is a box of its own. An element drawn absolute escapes every box round
// it up to the first one positioned or holding what is drawn fixed, and
// one drawn fixed escapes every box up to the first holding what is drawn
// fixed, and, where none does, the window's scroll with them.
export const holdersInBrowser = (
  element: Element,
  view: Window
): { readonly boxes: readonly BrowserHolder[]; readonly fixed: boolean } => {
  const page = element.ownerDocument
  const last = bodyIsBox(page, view) ? page.documentElement : page.body
  const boxes: BrowserHolder[] = []
  let position = view.getComputedStyle(element).position
  for (
    let node = parentOf(element);
    node !== null && node !== last && node !== page.documentElement;
    node = parentOf(node)
  ) {
    const style = view.getComputedStyle(node)
    // Drawn as its children alone, it has no box to clip with or hold by.
    if (style.display === 'contents') continue
    const holdsAll = holdsFixed(style)
    if (position === 'fixed' && !holdsAll) continue
    const positioned =
      holdsAll || (style.position !== '' && style.position !== 'static')
    if (position === 'absolute' && !positioned) continue
    boxes.push({ node, style })
    position = style.position
  }
  return { boxes, fixed: position === 'fixed' }
}

// THE BOXES THAT CLIP AN ELEMENT IN A BROWSER: each box that holds it
// whose overflow is not visible, and the layer stands for the window. Counting a box
// that does not clip would hide a card for good and hold the tour, so a
// box is left out where that is in doubt.
export const clipsInBrowser = (element: TourElement): readonly TourBox[] => {
  if (!isElement(element)) return []
  const view = element.ownerDocument.defaultView
  if (view === null) return []
  return holdersInBrowser(element, view)
    .boxes.filter(({ style }) =>
      [style.overflow, style.overflowX, style.overflowY].some(clips)
    )
    .map(({ node }) => node)
}

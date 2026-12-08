import { useMemo } from 'react'
import type { ReactNode } from 'react'
import type { TourSize } from './tourPlacement.js'
import { useRegisteringRef } from './tourRef.js'
import type { TourRef } from './tourRef.js'
import type { TourElement, TourRect, TourRegistry } from './tourRegistry.js'
import { overlap, windowSight } from './tourSight.js'
import type { TourSight } from './tourSight.js'
import { useTourRegistry } from './useTourItem.js'

// CLIPPING BOXES, NAMED BY THE APPLICATION: for a platform that can
// measure a view but cannot say what is drawn on top of it (React Native
// can't), the boxes that cut off what lies outside them are what hide a
// control inside the window. The application wraps each one that holds a
// control with a card, and the box registers its element. A box cuts off
// the controls its element holds, so it matters only where an element is
// drawn, not where in React a control declares its card: a control that
// declares its card in the component that draws the box is cut off by it
// as one drawn further in is, and one drawn through a portal outside the
// box's element is not. Content drawn over the page while it stays inside
// a box in the tree is named as a layer.

export interface TourClipBoxProps {
  // Draws the box, putting the ref it is handed on the box's own element.
  children: (ref: TourRef) => ReactNode
}

// A BOX THAT CUTS OFF WHAT LIES OUTSIDE IT, such as a scroll view:
//
//   <TourClipBox>{(ref) => <ScrollView ref={ref}>…</ScrollView>}</TourClipBox>
//
// A component that hands its child a ref, rather than a hook, so that a
// class component can name its box too. An element that is also a control
// with a card takes both refs, handed on by a function of its own. With no
// registry above it, it does nothing.
export const TourClipBox = ({ children }: TourClipBoxProps): ReactNode => {
  const registry = useTourRegistry()
  const register = useMemo(
    () =>
      registry === null
        ? null
        : (element: TourElement) => registry.registerClipBox(element),
    [registry]
  )
  return children(useRegisteringRef(register))
}

export interface TourLayerProps {
  // Draws the layer, putting the ref it is handed on its own element.
  children: (ref: TourRef) => ReactNode
}

// A LAYER DRAWN OVER THE PAGE, whose content is drawn outside the boxes
// that hold it in the tree: React Native draws a Modal's content in a
// window of its own, and a browser draws an element with position: fixed,
// or one in the top layer (a dialog opened with showModal, a popover),
// outside its scroll box. A box that holds the layer does not cut off
// what the layer holds; a box inside the layer still does.
//
//   <Modal><TourLayer>{(ref) => <View ref={ref}>…</View>}</TourLayer></Modal>
//
// It hides nothing: what it covers stays in sight to `clipSight`, so an
// application does not look while a layer hides what lies beneath it.
// With no registry above it, it does nothing.
export const TourLayer = ({ children }: TourLayerProps): ReactNode => {
  const registry = useTourRegistry()
  const register = useMemo(
    () =>
      registry === null
        ? null
        : (element: TourElement) => registry.registerLayer(element),
    [registry]
  )
  return children(useRegisteringRef(register))
}

// Node.DOCUMENT_POSITION_CONTAINED_BY, which React Native answers too.
const CONTAINED_BY = 16

const holds = (outer: TourElement, inner: TourElement): boolean =>
  (outer.compareDocumentPosition(inner) & CONTAINED_BY) !== 0

// A box cuts off a control its element holds, unless a layer lies between
// them, drawing the control outside the box.
const cuts = (
  box: TourElement,
  control: TourElement,
  layers: readonly TourElement[]
): boolean =>
  holds(box, control) &&
  !layers.some(
    (layer) => holds(box, layer) && (layer === control || holds(layer, control))
  )

// A number the element answers under the name, if it answers one: a
// browser's element and React Native's answer their client and offset
// sizes, which the type of a registered element does not promise.
const numberOf = (element: TourElement, name: string): number | null => {
  const value: unknown = Reflect.get(element, name)
  return typeof value === 'number' ? value : null
}

// WHERE A BOX CUTS OFF ITS CONTENT: inside its border, and short of a
// scrollbar that takes room from it, as a browser's classic scrollbar does
// on Windows and Linux. The border box overstates it by both. The client
// box says where, in sizes laid out before any transform, so it is scaled
// by how the border box is drawn against its laid-out (offset) size. An
// element that answers no client box, or has no laid-out size, cuts at
// its border box.
const clipRect = (element: TourElement): TourRect => {
  const rect = element.getBoundingClientRect()
  const left = numberOf(element, 'clientLeft')
  const top = numberOf(element, 'clientTop')
  const width = numberOf(element, 'clientWidth')
  const height = numberOf(element, 'clientHeight')
  const outerWidth = numberOf(element, 'offsetWidth')
  const outerHeight = numberOf(element, 'offsetHeight')
  if (
    left === null ||
    top === null ||
    width === null ||
    height === null ||
    outerWidth === null ||
    outerHeight === null ||
    outerWidth <= 0 ||
    outerHeight <= 0
  ) {
    return rect
  }
  const across = rect.width / outerWidth
  const down = rect.height / outerHeight
  return {
    left: rect.left + left * across,
    top: rect.top + top * down,
    width: width * across,
    height: height * down,
  }
}

const encloses = (box: TourRect, part: TourRect): boolean =>
  part.left >= box.left &&
  part.top >= box.top &&
  part.left + part.width <= box.left + box.width &&
  part.top + part.height <= box.top + box.height

// THE PART INSIDE THE WINDOW AND EVERY CLIPPING BOX THAT HOLDS THE
// CONTROL: the measure of sight for an application that names its boxes
// and layers, given the registry. It sees nothing drawn over a control,
// so it suits an application that does not look while something hides
// part of the page.
//
// It measures the boxes as it is made, so make one for each look, and
// for each call of `showingRect`. A box that already encloses what is in
// sight of a control cannot cut it, so only the others are asked whether
// they hold it.
export const clipSight = (
  screen: TourSize,
  registry: Pick<TourRegistry, 'clipBoxes' | 'layers'>
): TourSight => {
  const inWindow = windowSight(screen)
  const measured = registry.clipBoxes().map((element) => ({
    element,
    rect: clipRect(element),
  }))
  const layers = registry.layers()
  return (item, rect) => {
    let part = inWindow(item, rect)
    for (const box of measured) {
      if (part === null) return null
      if (encloses(box.rect, part)) continue
      if (cuts(box.element, item.element, layers)) {
        part = overlap(part, box.rect)
      }
    }
    return part
  }
}

import { useMemo } from 'react'
import type { ReactNode } from 'react'
import type { TourSize } from './tourPlacement.js'
import { useRegisteringRef } from './tourRef.js'
import type { TourRef } from './tourRef.js'
import type { TourElement, TourRect, TourRegistry } from './tourRegistry.js'
import { enclosesSpan, overlap, windowSight } from './tourSight.js'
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
// box's element is not. Content the box does not cut off though its
// element holds it is named as a layer.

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

// A LAYER: content the boxes that hold it in the tree do not cut off.
// React Native draws a Modal's content in a window of its own. A browser
// clips content by its containing block, not by the element that holds
// it, so a box does not clip an element in the top layer (a dialog opened
// with showModal, a popover), one with position: fixed, or one with
// position: absolute whose positioned ancestor lies outside the box; but
// it does clip one whose containing block lies inside it, such as an
// element with position: fixed inside a transformed one. A box that holds
// the layer does not cut off what the layer holds; a box inside the layer
// still does.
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
// them, drawing the control outside the box; and a card registered on the
// box's own element, which rings what a function measures, such as a part
// of a drawing the box pans.
const cuts = (
  box: TourElement,
  control: TourElement,
  layers: readonly TourElement[]
): boolean =>
  (box === control || holds(box, control)) &&
  !layers.some(
    (layer) => holds(box, layer) && (layer === control || holds(layer, control))
  )

const encloses = (box: TourRect, part: TourRect): boolean =>
  enclosesSpan(box.left, box.width, part.left, part.width) &&
  enclosesSpan(box.top, box.height, part.top, part.height)

// THE PART INSIDE THE WINDOW AND EVERY CLIPPING BOX THAT HOLDS THE
// CONTROL: the measure of sight for an application that names its boxes
// and layers, given the registry. It sees nothing drawn over a control,
// so it suits an application that does not look while something hides
// part of the page.
//
// A box cuts at its border box, which overstates what it shows by its
// border and by a classic scrollbar, a few points that count towards a
// control being in sight. Its client box says where it cuts exactly, but
// a browser answers that in whole pixels while it draws the box at
// fractions, so a control flush against the border would be cut off by
// the rounding and never come due.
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
    rect: element.getBoundingClientRect(),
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

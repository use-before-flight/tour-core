import { useCallback, useRef } from 'react'
import type { ReactNode } from 'react'
import type { TourElement, TourRect } from './tourRegistry.js'
import type { TourSize } from './tourPlacement.js'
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
// box's element is not.

export interface TourClipBoxProps {
  // Draws the box, putting the ref it is handed on the box's own element.
  children: (ref: (element: TourElement | null) => void) => ReactNode
}

// A BOX THAT CUTS OFF WHAT LIES OUTSIDE IT, such as a scroll view:
//
//   <TourClipBox>{(ref) => <ScrollView ref={ref}>…</ScrollView>}</TourClipBox>
//
// A component that hands its child a ref, rather than a hook, so that a
// class component can name its box too. The ref keeps nothing for React to
// call on its way out, and unregisters when handed nothing, so it still
// works wrapped in another function that hands the element on and answers
// nothing. With no registry above it, it does nothing.
export const TourClipBox = ({ children }: TourClipBoxProps): ReactNode => {
  const registry = useTourRegistry()
  const unregister = useRef<(() => void) | null>(null)
  const ref = useCallback(
    (element: TourElement | null) => {
      unregister.current?.()
      unregister.current =
        registry === null || element === null
          ? null
          : registry.registerClipBox(element)
    },
    [registry]
  )
  return children(ref)
}

// Node.DOCUMENT_POSITION_CONTAINED_BY, which React Native answers too.
const CONTAINED_BY = 16

const encloses = (box: TourRect, part: TourRect): boolean =>
  part.left >= box.left &&
  part.top >= box.top &&
  part.left + part.width <= box.left + box.width &&
  part.top + part.height <= box.top + box.height

// THE PART INSIDE THE WINDOW AND EVERY CLIPPING BOX THAT HOLDS THE
// CONTROL: the measure of sight for an application that names its boxes,
// given `registry.clipBoxes()`. It sees nothing drawn over a control, so
// it suits an application where nothing is but what the application does
// not look through, such as its dialogs.
//
// It measures the boxes as it is made, so make one for each look, and
// for each call of `showingRect`. A box
// that already encloses what is in sight of a control cannot cut it, so
// only the others are asked whether they hold it.
export const clipSight = (
  screen: TourSize,
  boxes: readonly TourElement[]
): TourSight => {
  const inWindow = windowSight(screen)
  const measured = boxes.map((element) => ({
    element,
    rect: element.getBoundingClientRect(),
  }))
  return (item, rect) => {
    let part = inWindow(item, rect)
    for (const box of measured) {
      if (part === null) return null
      if (encloses(box.rect, part)) continue
      if (box.element.compareDocumentPosition(item.element) & CONTAINED_BY) {
        part = overlap(part, box.rect)
      }
    }
    return part
  }
}

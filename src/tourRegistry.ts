import type { TourCardSpec } from './tourSpec.js'

// THE CARDS ON THE PAGE NOW: each control that is drawn registers the
// card that explains it, with its element, and unregisters as it goes;
// and so does each clipping box and layer the application names. Kept
// outside any store, because it holds elements.

export type TourRect = {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

// WHAT A CARD IS PLACED BY: an element that can say where it is on the
// screen and whether another comes before or after it in the page, or
// holds it. A browser's element has both, and so has React Native's.
// Each takes only its own kind of node to compare with, which this cannot
// name without naming one of them; the registry only ever hands it
// another registered element.
export interface TourElement {
  getBoundingClientRect(): TourRect
  compareDocumentPosition(other: object): number
}

// WHAT THE CARD RINGS: its element (the usual case); nothing, standing in
// the middle of the screen; or whatever a function measures, for a thing
// that has no element of its own, such as a part of a drawing.
export type TourRing = 'element' | 'nothing' | (() => TourRect | null)

export type TourItem = {
  readonly card: TourCardSpec
  // The card's place in page order, and what it rings by default.
  readonly element: TourElement
  readonly ring: TourRing
}

// A LAYER DRAWN OVER THE PAGE, as `TourLayer` names one, for `clipSight`.
export type TourLayerElement = {
  readonly element: TourElement
  // Whether it hides the page beneath it while it is drawn.
  readonly covers: boolean
}

export const createTourRegistry = () => {
  const items = new Set<TourItem>()
  // One entry a registration, so an element named twice stays a box until
  // both have gone.
  const boxes = new Set<{ readonly element: TourElement }>()
  const layers = new Set<TourLayerElement>()
  const listeners = new Set<() => void>()
  let version = 0
  const changed = () => {
    version += 1
    for (const listener of listeners) listener()
  }
  return {
    // Answers the way to unregister.
    register(item: TourItem): () => void {
      items.add(item)
      changed()
      return () => {
        if (items.delete(item)) changed()
      }
    },
    items(): readonly TourItem[] {
      return [...items]
    },
    // A CLIPPING BOX: a view that cuts off whatever of its content lies
    // outside it, such as a scroll view, for `clipSight`. Not a change
    // listeners hear of: a box decides nothing until a conductor looks,
    // and it looks on its timer while any card is unseen. Answers the way
    // to unregister.
    registerClipBox(element: TourElement): () => void {
      const box = { element }
      boxes.add(box)
      return () => {
        boxes.delete(box)
      }
    },
    clipBoxes(): readonly TourElement[] {
      return [...new Set([...boxes].map((box) => box.element))]
    },
    // A LAYER: content drawn over the page, outside the boxes that hold it.
    // Like a box, not a change listeners hear of. Answers the way to
    // unregister.
    registerLayer(element: TourElement, covers: boolean): () => void {
      const layer = { element, covers }
      layers.add(layer)
      return () => {
        layers.delete(layer)
      }
    },
    layers(): readonly TourLayerElement[] {
      return [...layers]
    },
    // Changes with every registration and unregistration of a card.
    version(): number {
      return version
    },
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export type TourRegistry = ReturnType<typeof createTourRegistry>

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

// The build names no platform's library, so it declares the one thing it
// uses beyond the language, which every platform it runs on has.
declare const queueMicrotask: (callback: () => void) => void

export const createTourRegistry = () => {
  const items = new Set<TourItem>()
  // One entry a registration, so an element named twice stays a box until
  // both have gone.
  const boxes = new Set<{ readonly element: TourElement }>()
  // One entry a registration, as for boxes.
  const layers = new Set<{ readonly element: TourElement }>()
  const listeners = new Set<() => void>()
  let version = 0
  let telling = false
  // LISTENERS HEAR ONCE REACT HAS FINISHED DRAWING, in a microtask, once
  // for however many changes: React attaches a box's or a layer's ref
  // after the refs of the controls inside it, and a ref passed on by a new
  // function at each drawing is handed null and then its element again. A
  // listener told at once would look at a control without the box that
  // cuts it off, or find a control gone that is still drawn.
  const changed = () => {
    version += 1
    if (telling) return
    telling = true
    queueMicrotask(() => {
      telling = false
      for (const listener of listeners) listener()
    })
  }
  // Answers the way to unregister an entry, once.
  const add = <T>(entries: Set<T>, entry: T): (() => void) => {
    entries.add(entry)
    changed()
    return () => {
      if (entries.delete(entry)) changed()
    }
  }
  return {
    // Answers the way to unregister.
    register(item: TourItem): () => void {
      return add(items, item)
    },
    items(): readonly TourItem[] {
      return [...items]
    },
    // A CLIPPING BOX: a view that cuts off whatever of its content lies
    // outside it, such as a scroll view, for `clipSight`. Answers the way
    // to unregister.
    registerClipBox(element: TourElement): () => void {
      return add(boxes, { element })
    },
    clipBoxes(): readonly TourElement[] {
      return [...new Set([...boxes].map((box) => box.element))]
    },
    // A LAYER: content drawn over the page, outside the boxes that hold it.
    // Answers the way to unregister.
    registerLayer(element: TourElement): () => void {
      return add(layers, { element })
    },
    layers(): readonly TourElement[] {
      return [...new Set([...layers].map((layer) => layer.element))]
    },
    // Changes with every registration and unregistration, of a card, a
    // box or a layer.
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

import type { TourCardSpec } from './tourSpec.js'

// THE CARDS ON THE PAGE NOW: each control that is drawn registers the
// card that explains it, with its element, and unregisters as it goes.
// Kept outside any store, because it holds elements.

export type TourRect = {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

// WHAT A CARD IS PLACED BY: an element that can say where it is on the
// screen and whether another comes before or after it in the page. A
// browser's element has both, and so has React Native's. Each takes only
// its own kind of node to compare with, which this cannot name without
// naming one of them; the registry only ever hands it another registered
// element.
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

export const createTourRegistry = () => {
  const items = new Set<TourItem>()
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
    // Changes with every registration and unregistration.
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

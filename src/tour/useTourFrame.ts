import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { TourShowing } from '../tourDecide.js'
import { showingItem } from '../tourDue.js'
import { placeTourCard, TOUR_RING_GROWTH, unionOf } from '../tourPlacement.js'
import type { TourPlacement, TourSize } from '../tourPlacement.js'
import type { TourElement, TourRect, TourRegistry } from '../tourRegistry.js'
import type {
  TourBaseProps,
  TourBox,
  TourDisplay,
  TourPlatform,
} from './tourProps.js'

export type TourFrameOptions = {
  readonly registry: TourRegistry
  readonly showing: TourShowing | null
  readonly look: () => void
  readonly keepClear: TourBaseProps['keepClear']
  readonly fail: (error: unknown) => void
  readonly platform: TourPlatform
}

const from = (rect: TourRect, origin: TourRect): TourRect => ({
  left: rect.left - origin.left,
  top: rect.top - origin.top,
  width: rect.width,
  height: rect.height,
})

const grown = (rect: TourRect): TourRect => ({
  left: rect.left - TOUR_RING_GROWTH,
  top: rect.top - TOUR_RING_GROWTH,
  width: rect.width + 2 * TOUR_RING_GROWTH,
  height: rect.height + 2 * TOUR_RING_GROWTH,
})

type Edges = {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

const edges = (rect: TourRect): Edges => ({
  left: rect.left,
  top: rect.top,
  right: rect.left + rect.width,
  bottom: rect.top + rect.height,
})

const inside = (area: Edges, box: TourBox): Edges => {
  const clip = edges(box.getBoundingClientRect())
  return {
    left: Math.max(area.left, clip.left),
    top: Math.max(area.top, clip.top),
    right: Math.min(area.right, clip.right),
    bottom: Math.min(area.bottom, clip.bottom),
  }
}

// A list not yet drawn has no size, and lies nowhere to stand clear of.
const hasArea = (rect: TourRect): boolean => rect.width > 0 && rect.height > 0

// Whether some of what a card rings can be seen in an area, the layer cut
// down by every box that clips it, which may leave nothing. A control with
// no width, or no height, is seen while it lies strictly inside the area.
const seenIn = (rect: TourRect, area: Edges): boolean => {
  const { left, top, right, bottom } = edges(rect)
  return (
    area.left < area.right &&
    area.top < area.bottom &&
    left < area.right &&
    right > area.left &&
    top < area.bottom &&
    bottom > area.top
  )
}

const sameRect = (a: TourRect | null, b: TourRect | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.height === b.height)

const sameDisplay = (a: TourDisplay | null, b: TourDisplay): boolean =>
  a !== null &&
  a.card === b.card &&
  a.onScreen === b.onScreen &&
  a.layer.width === b.layer.width &&
  a.layer.height === b.layer.height &&
  sameRect(a.rect, b.rect) &&
  sameRect(a.around, b.around) &&
  sameRect(a.keepClear, b.keepClear)

// WHAT THE LAYER DRAWS, kept outside React and read through
// useSyncExternalStore: React renders a change to such a store in a
// microtask, before the browser paints, where a state set on an animation
// frame is rendered after it, and the ring and card would be painted a
// frame behind a moving control.
const createDisplayStore = () => {
  let value: TourDisplay | null = null
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set: (next: TourDisplay | null) => {
      if (next === null ? value === null : sameDisplay(value, next)) return
      value = next
      for (const listener of listeners) listener()
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

// THE FRAME LOOP, for as long as a card shows: at every frame it measures
// what the card rings, what its control has open, the layer and the boxes
// that clip the control, so the ring and card move with the control as the
// page scrolls and stand clear of a list it opens, and are drawn only
// while some of the control can be seen. A card that rings a measured part
// of its element rings no control that opens anything. It measures first as
// the card arrives, before it is painted, so the card before it is never
// painted in its place; and then it reveals the control and announces the
// card. The boxes are found again only for a new element, as a list's row
// drawn again is. When the control has gone, it asks the conductor to
// look, once until the conductor answers, which withdraws the card. A
// frame runs outside React, so what it throws goes to `fail`, and it asks
// for no more frames.
export const useTourFrame = (options: TourFrameOptions): TourDisplay | null => {
  const { registry, showing } = options
  const [store] = useState(createDisplayStore)
  const display = useSyncExternalStore(store.subscribe, store.get, store.get)
  const latest = useRef(options)
  useLayoutEffect(() => {
    latest.current = options
  })

  useLayoutEffect(() => {
    if (showing === null) {
      store.set(null)
      return
    }
    const { card } = showing
    let frame: number | null = null
    let first = true
    let asked = false
    let clipped: {
      readonly element: TourElement
      readonly boxes: readonly TourBox[]
    } | null = null
    const tick = () => {
      const { look, keepClear, platform } = latest.current
      const found = showingItem(registry.items(), card.id)
      if (found === undefined) {
        if (!asked) look()
        asked = true
        return
      }
      asked = false
      const layer = platform.measureLayer()
      if (layer === null) return
      if (first) {
        first = false
        if (found.rect !== null) platform.reveal(found.item.element)
        platform.announce(found.item.card)
      }
      const { element, ring: rings } = found.item
      let seen = true
      if (found.rect !== null) {
        if (clipped?.element !== element) {
          clipped = { element, boxes: platform.clipsOf(element) }
        }
        seen = seenIn(found.rect, clipped.boxes.reduce(inside, edges(layer)))
      }
      const rect = found.rect === null ? null : from(found.rect, layer)
      const ring = rect === null ? null : grown(rect)
      const around =
        found.rect === null || rings !== 'element'
          ? found.rect
          : platform
              .openedBy(element)
              .map((box) => box.getBoundingClientRect())
              .filter(hasArea)
              .reduce(unionOf, found.rect)
      const clear =
        found.rect === null || keepClear === undefined
          ? null
          : keepClear(found.rect, element)
      const next: TourDisplay = {
        card: found.item.card,
        rect,
        ring,
        around: around === null ? null : from(around, layer),
        layer: { width: layer.width, height: layer.height },
        keepClear: clear === null ? null : from(clear, layer),
        onScreen: seen,
      }
      store.set(next)
    }
    const loop = () => {
      frame = null
      try {
        tick()
      } catch (error) {
        latest.current.fail(error)
        return
      }
      frame = requestAnimationFrame(loop)
    }
    loop()
    return () => {
      if (frame !== null) cancelAnimationFrame(frame)
    }
  }, [registry, showing, store])

  return display
}

// WHERE THE CARD IS DRAWN, worked out before it is painted from its own
// size as it has just been drawn: placed from the size of the card before
// it, a new card would be painted for a frame where it does not belong and
// then move. Until then it is drawn, to be measured, but not seen.
export const useTourPlacement = (
  display: TourDisplay | null,
  measureCard: () => TourSize | null
): TourPlacement | null => {
  const [placement, setPlacement] = useState<
    (TourPlacement & { readonly id: string }) | null
  >(null)
  useLayoutEffect(() => {
    if (display === null || !display.onScreen) return
    const card = measureCard()
    if (card === null) return
    const { left, top } = placeTourCard({
      ring: display.rect,
      around: display.around,
      card,
      screen: display.layer,
      keepClear: display.keepClear,
    })
    setPlacement((was) =>
      was?.id === display.card.id && was.left === left && was.top === top
        ? was
        : { id: display.card.id, left, top }
    )
  }, [display, measureCard])
  return display !== null && placement?.id === display.card.id
    ? placement
    : null
}

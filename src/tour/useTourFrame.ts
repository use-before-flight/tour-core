import { useLayoutEffect, useRef, useState } from 'react'
import { tourProgress } from '../tourDecide.js'
import type { TourShowing } from '../tourDecide.js'
import { showingItem } from '../tourDue.js'
import { placeTourCard, TOUR_RING_GROWTH } from '../tourPlacement.js'
import type { TourPlacement, TourSize } from '../tourPlacement.js'
import type { TourRect, TourRegistry } from '../tourRegistry.js'
import type { TourBaseProps, TourDisplay, TourPlatform } from './tourProps.js'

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

const overlaps = (rect: TourRect, size: TourSize): boolean =>
  rect.left < size.width &&
  rect.left + rect.width > 0 &&
  rect.top < size.height &&
  rect.top + rect.height > 0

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
  a.key === b.key &&
  a.card === b.card &&
  a.progress === b.progress &&
  a.onScreen === b.onScreen &&
  a.layer.width === b.layer.width &&
  a.layer.height === b.layer.height &&
  sameRect(a.rect, b.rect) &&
  sameRect(a.keepClear, b.keepClear)

// THE FRAME LOOP, for as long as a card shows: at every frame it measures
// what the card rings and the layer, so the ring and card move with the
// control as the page scrolls. It measures first as the card arrives,
// before it is painted, so the card before it is never painted in its
// place; and then it reveals the control and announces the card. When the
// control has gone, it asks the conductor to look, once until the
// conductor answers, which withdraws the card. A frame runs outside React,
// so what it throws goes to `fail`, and it asks for no more frames.
export const useTourFrame = (options: TourFrameOptions): TourDisplay | null => {
  const { registry, showing } = options
  const [display, setDisplay] = useState<TourDisplay | null>(null)
  const latest = useRef(options)
  useLayoutEffect(() => {
    latest.current = options
  })

  useLayoutEffect(() => {
    if (showing === null) {
      setDisplay(null)
      return
    }
    const { card, passed } = showing
    const key = `${card.id}:${passed}`
    let frame: number | null = null
    let first = true
    let asked = false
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
      const rect = found.rect === null ? null : from(found.rect, layer)
      const ring = rect === null ? null : grown(rect)
      const clear =
        found.rect === null || keepClear === undefined
          ? null
          : keepClear(found.rect)
      const size = { width: layer.width, height: layer.height }
      const next: TourDisplay = {
        key,
        card: found.item.card,
        progress: tourProgress(showing),
        rect,
        ring,
        layer: size,
        keepClear: clear === null ? null : from(clear, layer),
        onScreen: ring === null || overlaps(ring, size),
      }
      setDisplay((was) => (sameDisplay(was, next) ? was : next))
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
  }, [registry, showing])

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
    (TourPlacement & { readonly key: string }) | null
  >(null)
  useLayoutEffect(() => {
    if (display === null || !display.onScreen) return
    const card = measureCard()
    if (card === null) return
    const { left, top } = placeTourCard({
      ring: display.rect,
      card,
      screen: display.layer,
      keepClear: display.keepClear,
    })
    setPlacement((was) =>
      was?.key === display.key && was.left === left && was.top === top
        ? was
        : { key: display.key, left, top }
    )
  }, [display, measureCard])
  return display !== null && placement?.key === display.key ? placement : null
}

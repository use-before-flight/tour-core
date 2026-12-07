import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useMemo,
  useRef,
} from 'react'
import type { ReactElement, ReactNode } from 'react'
import type { TourClip, TourRect } from './tourRegistry.js'
import { overlap, windowSight } from './tourSight.js'
import type { TourScreen, TourSight } from './tourSight.js'

// CLIPPING BOXES, NAMED BY THE APPLICATION: for a platform that can
// measure a view but cannot say what is drawn on top of it (React Native
// can't), the boxes that cut off what lies outside them are what hide a
// control inside the window. The application wraps each one that holds a
// control with a card, and every control registered inside it knows the
// box, and the boxes round that.

const TourClipContext = createContext<TourClip | null>(null)

export const useTourClip = (): TourClip | null => useContext(TourClipContext)

// What a clipping box must be able to say: where it is on the screen. A
// browser's element and React Native's both can.
export interface TourClipElement {
  getBoundingClientRect(): TourRect
}

export interface TourClipBoxProps {
  // Draws the box, putting the ref it is handed on the box's own element.
  children: (ref: (element: TourClipElement | null) => void) => ReactNode
}

// A BOX THAT CUTS OFF WHAT LIES OUTSIDE IT, such as a scroll view:
//
//   <TourClipBox>{(ref) => <ScrollView ref={ref}>…</ScrollView>}</TourClipBox>
//
// A component that hands its child a ref, rather than a hook, so that a
// class component can name its box too.
export const TourClipBox = ({ children }: TourClipBoxProps): ReactElement => {
  const outer = useContext(TourClipContext)
  const element = useRef<TourClipElement | null>(null)
  const clip = useMemo<TourClip>(
    () => ({
      rect: () => element.current?.getBoundingClientRect() ?? null,
      outer,
    }),
    [outer]
  )
  const ref = useCallback((drawn: TourClipElement | null) => {
    element.current = drawn
  }, [])
  return createElement(TourClipContext.Provider, { value: clip }, children(ref))
}

export interface TourUnclippedProps {
  children: ReactNode
}

// NO BOX ROUND WHAT IT HOLDS, for content drawn through a portal outside
// its box's element though inside the box in React: a menu's panel, say.
// Without it, that content would be measured against a box that does not
// hold it.
export const TourUnclipped = ({ children }: TourUnclippedProps): ReactElement =>
  createElement(TourClipContext.Provider, { value: null }, children)

// THE PART INSIDE THE WINDOW AND EVERY CLIPPING BOX ROUND THE CONTROL: the
// measure of sight for an application that names its boxes. It sees
// nothing drawn over a control, so it suits an application where nothing
// is, outside the dialogs a tour waits out. A box whose element is not
// drawn yet cuts off nothing.
//
// MAKE ONE FOR EACH LOOK. A long list's rows share one box, so each box
// is measured once, the first time a control inside it is, and kept for
// the measure's life; a measure kept from an earlier look would cut
// controls off where their boxes were then.
export const clipSight = (screen: TourScreen): TourSight => {
  const inWindow = windowSight(screen)
  const boxes = new Map<TourClip, TourRect | null>()
  const measured = (clip: TourClip): TourRect | null => {
    const known = boxes.get(clip)
    if (known !== undefined) return known
    const box = clip.rect()
    boxes.set(clip, box)
    return box
  }
  return (item, rect) => {
    let part = inWindow(item, rect)
    for (
      let clip = item.clip;
      clip !== null && part !== null;
      clip = clip.outer
    ) {
      const box = measured(clip)
      if (box !== null) part = overlap(part, box)
    }
    return part
  }
}

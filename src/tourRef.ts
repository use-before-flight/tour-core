import { useCallback, useState } from 'react'
import { afterDrawing } from './tourRegistry.js'
import type { TourElement } from './tourRegistry.js'

// A REF THAT REGISTERS ITS ELEMENT, as `useTourItem`, `TourClipBox` and
// `TourLayer` hand out. Handed an element, it registers it and answers the
// way to unregister it, which React calls as that element goes; so one
// ref can be on two elements at once, as a box is while an exit animation
// still draws the old one. Passed on by a function that answers nothing,
// it is handed null instead, which does not say which element went, so it
// lets go of each element no longer on the page.
//
// It lets go once React has finished drawing, and not at all if it is
// handed the element again by then. A function written anew at each
// drawing has React take the ref from its element and hand it back every
// time; were the registry told, a page that draws again whenever the
// registry changes would never rest.
//
// Handed null, it keeps an element still on the page: one that a function
// answering nothing has stopped passing it on to, so a card that should
// not show is made null; and one React has hidden (an Activity set hidden,
// a Suspense boundary showing its fallback again), which React hands it
// again as it shows the content, and tells it nothing of as it removes
// the content. The registry leaves out an element once it has left the
// page.
export type TourRef = (element: TourElement | null) => (() => void) | undefined

type Register = (element: TourElement) => () => void

type Holding = {
  readonly register: Register
  readonly unregister: () => void
  readonly letGo: () => void
  // Whether React has said the element may have gone: 'gone' when it
  // called the way to unregister it, 'unsure' when it handed the ref null.
  doubt: 'none' | 'gone' | 'unsure'
}

const createHold = () => {
  const held = new Map<TourElement, Holding>()
  // Only the latest call settles, for every element in doubt, so a
  // microtask that never runs leaves the next call to settle.
  let calls = 0
  const settle = () => {
    calls += 1
    const call = calls
    afterDrawing(() => {
      if (call !== calls) return
      for (const [element, holding] of held) {
        if (
          holding.doubt === 'gone' ||
          (holding.doubt === 'unsure' && !element.isConnected)
        ) {
          held.delete(element)
          holding.unregister()
        } else {
          holding.doubt = 'none'
        }
      }
    })
  }
  return (
    register: Register | null,
    element: TourElement | null
  ): (() => void) | undefined => {
    if (element === null) {
      for (const holding of held.values()) {
        if (holding.doubt === 'none') holding.doubt = 'unsure'
      }
      settle()
      return undefined
    }
    const holding = held.get(element)
    if (holding !== undefined && holding.register === register) {
      holding.doubt = 'none'
      return holding.letGo
    }
    // Registered for a card this ref no longer declares.
    if (holding !== undefined) {
      held.delete(element)
      holding.unregister()
    }
    if (register === null) return undefined
    const next: Holding = {
      register,
      unregister: register(element),
      letGo: () => {
        if (held.get(element) !== next) return
        next.doubt = 'gone'
        settle()
      },
      doubt: 'none',
    }
    held.set(element, next)
    return next.letGo
  }
}

export const useRegisteringRef = (register: Register | null): TourRef => {
  const [hold] = useState(createHold)
  return useCallback(
    (element: TourElement | null) => hold(register, element),
    [hold, register]
  )
}

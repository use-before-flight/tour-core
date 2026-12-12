import { useCallback, useState } from 'react'
import type { TourElement } from './tourRegistry.js'

// A REF THAT REGISTERS ITS ELEMENT, as `useTourItem` hands out. Handed an
// element, it registers it and answers the way to unregister it, which
// React calls as that element goes; so one ref can be on two elements at
// once, as during an exit animation. Handed null, as a function that hands
// it on and answers nothing hands it as the element goes, it unregisters
// every element it registered, since null does not say which one went.
//
// It is made again only when what it registers changes, so React takes it
// from its element and hands it back only then. A function that hands it
// on and is written anew at each drawing has React do so at every drawing,
// unregistering and registering the card again each time.
export type TourRef = (element: TourElement | null) => (() => void) | undefined

type Register = (element: TourElement) => () => void

export const useRegisteringRef = (register: Register | null): TourRef => {
  const [held] = useState(() => new Set<() => void>())
  return useCallback(
    (element: TourElement | null) => {
      if (element === null) {
        for (const unregister of held) unregister()
        held.clear()
        return undefined
      }
      if (register === null) return undefined
      const unregister = register(element)
      held.add(unregister)
      return () => {
        if (held.delete(unregister)) unregister()
      }
    },
    [held, register]
  )
}

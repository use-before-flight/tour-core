import { useCallback, useState } from 'react'
import type { TourElement } from './tourRegistry.js'

// A REF THAT REGISTERS ITS ELEMENT, as `useTourItem`, `TourClipBox` and
// `TourLayer` hand out. Handed an element, it registers it and answers the
// way to unregister exactly that registration, which React calls as that
// element goes; so one ref can be on two elements at once, as a box is
// while an exit animation still draws the old one. Wrapped in a function
// that answers nothing, it is handed null instead, and unregisters
// everything it registered, since null does not say which element went;
// so a ref handed on that way belongs on one element at a time.
export type TourRef = (element: TourElement | null) => (() => void) | undefined

export const useRegisteringRef = (
  register: ((element: TourElement) => () => void) | null
): TourRef => {
  const [held] = useState(() => new Set<() => void>())
  return useCallback(
    (element: TourElement | null) => {
      if (element === null) {
        for (const unregister of [...held]) unregister()
        return undefined
      }
      if (register === null) return undefined
      const registered = register(element)
      const unregister = () => {
        if (held.delete(unregister)) registered()
      }
      held.add(unregister)
      return unregister
    },
    [held, register]
  )
}

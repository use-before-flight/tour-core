import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
} from 'react'
import { useTourClip } from './tourClip.js'
import type { TourElement, TourRect, TourRegistry } from './tourRegistry.js'
import type { TourCardSpec } from './tourSpec.js'

// THE REGISTRY OF THE PAGE, handed down to every control that declares a
// card. A context reaches into portals, so a control drawn in a menu's
// panel registers as one drawn in place does.
const TourRegistryContext = createContext<TourRegistry | null>(null)

export const TourRegistryProvider = TourRegistryContext.Provider

export const useTourRegistry = (): TourRegistry | null =>
  useContext(TourRegistryContext)

// A CONTROL DECLARES ITS CARD: the answer is a ref for the element the
// card rings, which registers the card while that element is drawn and
// unregisters it as the element goes. With no registry above it, in a
// story or a test of the control alone, it does nothing.
//
// A NULL CARD REGISTERS NOTHING: how a control makes its card depend on
// its own state, since a hook cannot be called only sometimes.
//
// `ring` says what the card rings when it is not the element: nothing, or
// what a function measures. The element still gives the card its place
// in page order. The latest function is the one called.
//
// The card registers with the innermost clipping box round the control,
// for a measure of sight that uses them.
export const useTourItem = (
  card: TourCardSpec | null,
  ring: 'nothing' | (() => TourRect | null) | undefined = undefined
): ((element: TourElement | null) => (() => void) | undefined) => {
  const registry = useContext(TourRegistryContext)
  const clip = useTourClip()
  const measure = useRef(ring)
  useLayoutEffect(() => {
    measure.current = ring
  })
  const kind =
    ring === undefined ? 'element' : ring === 'nothing' ? 'nothing' : 'measured'
  return useCallback(
    (element: TourElement | null) => {
      if (registry === null || card === null || element === null) {
        return undefined
      }
      return registry.register({
        card,
        element,
        ring:
          kind === 'measured'
            ? () => {
                const latest = measure.current
                return typeof latest === 'function' ? latest() : null
              }
            : kind,
        clip,
      })
    },
    [registry, card, kind, clip]
  )
}

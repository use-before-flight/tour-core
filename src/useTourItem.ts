import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react'
import { useRegisteringRef } from './tourRef.js'
import type { TourRef } from './tourRef.js'
import type { TourElement, TourRect, TourRegistry } from './tourRegistry.js'
import type { TourCardSpec } from './tourSpec.js'

// THE REGISTRY OF THE PAGE, handed down to every control that declares a
// card. A context reaches into portals, so a control drawn in a menu's
// panel registers as one drawn in place does.
const TourRegistryContext = createContext<TourRegistry | null>(null)

export const TourRegistryProvider = TourRegistryContext.Provider

export const useTourRegistry = (): TourRegistry | null =>
  useContext(TourRegistryContext)

export type TourItemRing = 'nothing' | (() => TourRect | null) | undefined

// A card's ref on a registry named outright, for `Tour`'s own welcome,
// which registers on the registry it provides below itself.
export const useRegistryItem = (
  registry: TourRegistry | null,
  card: TourCardSpec | null,
  ring: TourItemRing
): TourRef => {
  const measure = useRef(ring)
  useLayoutEffect(() => {
    measure.current = ring
  })
  const kind =
    ring === undefined ? 'element' : ring === 'nothing' ? 'nothing' : 'measured'
  const register = useMemo(
    () =>
      registry === null || card === null
        ? null
        : (element: TourElement) =>
            registry.register({
              card,
              element,
              ring:
                kind === 'measured'
                  ? () => {
                      const latest = measure.current
                      return typeof latest === 'function' ? latest() : null
                    }
                  : kind,
            }),
    [registry, card, kind]
  )
  return useRegisteringRef(register)
}

// A CONTROL DECLARES ITS CARD: the answer is a ref for the element the
// card rings, which registers the card while that element is drawn and
// unregisters it as the element goes (see `TourRef`). With no registry
// above it, in a story or a test of the control alone, it does nothing.
//
// A NULL CARD REGISTERS NOTHING: how a control makes its card depend on
// its own state, since a hook cannot be called only sometimes.
//
// `ring` says what the card rings when it is not the element: nothing, or
// what a function measures. The element still gives the card its place
// in page order. The latest function is the one called.
export const useTourItem = (
  card: TourCardSpec | null,
  ring: TourItemRing = undefined
): TourRef => useRegistryItem(useContext(TourRegistryContext), card, ring)

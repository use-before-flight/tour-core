import { useCallback, useState } from 'react'
import type { TourElement } from './tourRegistry.js'

// A REF THAT REGISTERS ITS ELEMENT, as `useTourItem`, `TourClipBox` and
// `TourLayer` hand out. Handed an element, it registers it and answers
// the way to unregister exactly that registration, which React calls as
// that element goes; so one ref can be on two elements at once, as a box
// is while an exit animation still draws the old one. Wrapped in a
// function that answers nothing, it is handed null instead, and
// unregisters everything it registered.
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

// Any function ref an application may merge with the tour's own.
type FunctionRef = (element: TourElement | null) => (() => void) | void

type Merges = {
  merged?: TourRef
  readonly next: WeakMap<FunctionRef, Merges>
}

const merges: Merges = { next: new WeakMap() }

const merge =
  (refs: readonly FunctionRef[]): TourRef =>
  (element) => {
    if (element === null) {
      for (const ref of refs) ref(null)
      return undefined
    }
    const undo = refs.map((ref) => {
      const cleanup = ref(element)
      return typeof cleanup === 'function' ? cleanup : () => ref(null)
    })
    return () => {
      for (const each of undo) each()
    }
  }

// ONE ELEMENT FOR SEVERAL REFS, such as a scroll view that is both a
// clipping box and a control with a card of its own. Hands the element to
// each, and answers the way to undo them all: each one's own, or the ref
// handed null for one that answered none. The same refs, in the same
// order, merge to the same ref, so a merge made while drawing does not
// make React unregister and register the element again at every drawing.
export const mergeTourRefs = (...refs: readonly FunctionRef[]): TourRef => {
  let node = merges
  for (const ref of refs) {
    let next = node.next.get(ref)
    if (next === undefined) {
      next = { next: new WeakMap() }
      node.next.set(ref, next)
    }
    node = next
  }
  node.merged ??= merge(refs)
  return node.merged
}

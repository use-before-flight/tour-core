import { useLayoutEffect, useRef } from 'react'
import type { RefObject } from 'react'
import { isElement } from './clipsInBrowser.js'

const isFocusable = (node: unknown): node is HTMLElement =>
  isElement(node) && 'focus' in node && typeof node.focus === 'function'

const relatedOf = (event: Event): unknown =>
  'relatedTarget' in event ? event.relatedTarget : null

// Nothing in the page has focus: the body has it, as once the element that
// had it has gone, or the layer has, as once a card closed from the
// keyboard has returned focus to it.
const nothingFocused = (layer: Element): boolean => {
  const { activeElement, body } = layer.ownerDocument
  return (
    activeElement === null || activeElement === body || activeElement === layer
  )
}

export type TourFocusOptions = {
  readonly layerRef: RefObject<unknown>
  readonly closeRef: RefObject<unknown>
  // The card showing, drawn or not; null for none.
  readonly showing: string | null
  // The card drawn; null for none.
  readonly drawn: string | null
  // Whether the card drawn is placed, and so can be seen and take focus.
  readonly placed: boolean
  readonly enabled: boolean
}

// A CARD THAT ARRIVES WHILE NOTHING HAS FOCUS TAKES IT ON ITS CLOSE BUTTON,
// so the card showing is the first thing the user can act on: the first
// card, the next once one is closed or withdrawn, or a card first drawn
// once its control is scrolled in. Where something in the page has focus,
// as the field the user is typing in, it stays there. A card drawn again
// once the user has scrolled its control back in has not arrived: a user
// scrolling with the keyboard has nothing focused, and a close button that
// took focus would take their next key.
//
// FOCUS RETURNS TO THE PAGE as a card the keyboard is in goes, whether it
// is closed, withdrawn or followed by the next card: to the element in the
// page that had focus as it moved into the card, or, where none had, to the
// layer, which comes first in the keyboard's order, so the next card takes
// focus as it arrives, or the next Tab reaches it. Focus that has left the
// card for the page stays where it is.
//
// The layer is listened to, as it lasts while cards come and go. A focused
// element taken from the page loses focus with no event in some browsers,
// and with one naming nothing in others, so focus counts as in the card
// until it is seen to move to the page, or to nothing while the card
// stays. Where `Tour` goes with focus in the card, focus returns before
// the layer is taken away.
export const useTourFocus = ({
  layerRef,
  closeRef,
  showing,
  drawn,
  placed,
  enabled,
}: TourFocusOptions): void => {
  // Where focus came from as it moved into the card, null for nowhere, and
  // undefined while it is not in the card.
  const came = useRef<HTMLElement | null | undefined>(undefined)
  const arrival = useRef({ showing, arrived: false })

  useLayoutEffect(() => {
    const layer = layerRef.current
    if (!enabled || !isElement(layer)) return
    const inLayer = (node: unknown): boolean =>
      isElement(node) && layer.contains(node)
    const entered = (event: Event) => {
      if (came.current !== undefined) return
      const from = relatedOf(event)
      came.current = isFocusable(from) && !inLayer(from) ? from : null
    }
    const left = (event: Event) => {
      const to = relatedOf(event)
      if (isElement(to)) {
        if (!inLayer(to)) came.current = undefined
        return
      }
      // Focus that leaves for nothing, as when the user clicks where
      // nothing takes focus, has left the card once React is done: a
      // browser that tells of focus lost as React takes a card away tells
      // before the focus is returned.
      queueMicrotask(() => {
        came.current = undefined
      })
    }
    layer.addEventListener('focusin', entered)
    layer.addEventListener('focusout', left)
    return () => {
      layer.removeEventListener('focusin', entered)
      layer.removeEventListener('focusout', left)
      if (came.current?.isConnected === true) {
        came.current.focus({ preventScroll: true })
      }
    }
  }, [layerRef, enabled])

  useLayoutEffect(() => {
    const from = came.current
    if (from === undefined) return
    came.current = undefined
    const layer = layerRef.current
    const to = from?.isConnected === true ? from : layer
    if (isFocusable(to)) to.focus({ preventScroll: true })
  }, [layerRef, drawn])

  useLayoutEffect(() => {
    if (arrival.current.showing !== showing) {
      arrival.current = { showing, arrived: false }
    }
    if (showing === null || drawn !== showing || !placed) return
    if (arrival.current.arrived) return
    arrival.current = { showing, arrived: true }
    const layer = layerRef.current
    const close = closeRef.current
    if (!enabled || !isElement(layer) || !isFocusable(close)) return
    if (nothingFocused(layer)) close.focus({ preventScroll: true })
  }, [layerRef, closeRef, showing, drawn, placed, enabled])
}

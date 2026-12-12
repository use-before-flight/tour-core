import { useLayoutEffect, useRef } from 'react';
import { isElement } from './clipsInBrowser.js';
const isFocusable = (node) => isElement(node) && 'focus' in node && typeof node.focus === 'function';
const relatedOf = (event) => 'relatedTarget' in event ? event.relatedTarget : null;
// FOCUS RETURNS TO THE PAGE as a card the keyboard is in goes, whether it
// is closed, withdrawn or followed by the next card: to the element in the
// page that had focus as it moved into the card, or, where none had, as
// when the user pressed Tab from the top of the page, to the layer, which
// comes first in the keyboard's order, so the next Tab reaches the next
// card's close button and then the page. Focus that has left the card for
// the page, or for nothing, stays where it is. Focus never moves to a card:
// one the user did not ask for would take the keys they meant for the page.
//
// The layer is listened to, as it lasts while cards come and go. A focused
// element taken from the page loses focus with no event in some browsers,
// and with one naming nothing in others, so focus counts as in the card
// until it is seen to move to the page, or to nothing while the card
// stays. Where `Tour` goes with focus in the card, focus returns before
// the layer is taken away.
export const useFocusReturn = (layerRef, card, enabled) => {
    // Where focus came from as it moved into the card, null for nowhere, and
    // undefined while it is not in the card.
    const came = useRef(undefined);
    useLayoutEffect(() => {
        const layer = layerRef.current;
        if (!enabled || !isElement(layer))
            return;
        const inLayer = (node) => isElement(node) && layer.contains(node);
        const entered = (event) => {
            if (came.current !== undefined)
                return;
            const from = relatedOf(event);
            came.current = isFocusable(from) && !inLayer(from) ? from : null;
        };
        const left = (event) => {
            const to = relatedOf(event);
            if (isElement(to)) {
                if (!inLayer(to))
                    came.current = undefined;
                return;
            }
            // Focus that leaves for nothing, as when the user clicks where
            // nothing takes focus, has left the card once React is done: a
            // browser that tells of focus lost as React takes a card away tells
            // before the focus is returned.
            queueMicrotask(() => {
                came.current = undefined;
            });
        };
        layer.addEventListener('focusin', entered);
        layer.addEventListener('focusout', left);
        return () => {
            layer.removeEventListener('focusin', entered);
            layer.removeEventListener('focusout', left);
            if (came.current?.isConnected === true) {
                came.current.focus({ preventScroll: true });
            }
        };
    }, [layerRef, enabled]);
    useLayoutEffect(() => {
        const from = came.current;
        if (from === undefined)
            return;
        came.current = undefined;
        const layer = layerRef.current;
        const to = from?.isConnected === true ? from : layer;
        if (isFocusable(to))
            to.focus({ preventScroll: true });
    }, [layerRef, card]);
};

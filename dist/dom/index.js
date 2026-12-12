import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, } from 'react';
import { createPortal } from 'react-dom';
import { clipsInBrowser } from '../tour/clipsInBrowser.js';
import { openedInBrowser } from '../tour/openedInBrowser.js';
import { revealInBrowser } from '../tour/revealInBrowser.js';
import { useTourFocus } from '../tour/useTourFocus.js';
import { TOUR_CLOSE_MARK } from '../tour/tourProps.js';
import { TourBoundary, tourLabels, useTourHost, useTourLayer, } from '../tour/useTour.js';
import { useTourPlacement } from '../tour/useTourFrame.js';
import { TOUR_SCREEN_EDGE } from '../tourPlacement.js';
import { TourRegistryProvider } from '../useTourItem.js';
export * from '../index.js';
// Over the whole window, whatever holds `Tour`, taking no press itself.
// A ring or card reaching past the window's edge is cut there, so it gives
// no box round the layer more to scroll. Focus returned to the layer draws
// no ring round the window.
const LAYER = {
    position: 'fixed',
    inset: 0,
    overflow: 'hidden',
    outline: 'none',
    pointerEvents: 'none',
};
const box = (rect) => ({
    position: 'absolute',
    boxSizing: 'border-box',
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
});
// The title, with the close button at its end on the line of its first
// words, however tall the application makes the button to be easy to
// press.
const HEADING = { display: 'flex', alignItems: 'baseline' };
const TITLE = { flex: '1 1 auto', minWidth: 0 };
// THE CARD AND ITS RING, fixed to the window, so no box that holds `Tour`
// clips them or stacks over them. Drawn before the page, they are raised
// over it only by the application's `layer` class. The card
// takes presses; every other press passes by to the page. It is announced
// politely as it arrives, from a live region already on the page, and
// takes focus as it arrives only while nothing has it.
const Layer = ({ styles, labels, registry, fail, ...rest }) => {
    const layerRef = useRef(null);
    const cardRef = useRef(null);
    const platform = useMemo(() => ({
        measureLayer: () => layerRef.current?.getBoundingClientRect() ?? null,
        clipsOf: clipsInBrowser,
        openedBy: openedInBrowser,
        reveal: revealInBrowser,
        announce: () => { },
    }), []);
    const { display, close } = useTourLayer({
        ...rest,
        registry,
        fail,
        platform,
    });
    const measureCard = useCallback(() => {
        const card = cardRef.current;
        return card === null
            ? null
            : { width: card.offsetWidth, height: card.offsetHeight };
    }, []);
    const placement = useTourPlacement(display, measureCard);
    const titleId = useId();
    const words = tourLabels(labels);
    const drawn = display?.onScreen === true ? display : null;
    const closeRef = useRef(null);
    useTourFocus({
        layerRef,
        closeRef,
        showing: display?.card.id ?? null,
        drawn: drawn?.card.id ?? null,
        placed: placement !== null,
        enabled: true,
    });
    return (_jsxs("div", { ref: layerRef, tabIndex: -1, "data-testid": "tour-layer", className: styles.layer, style: LAYER, children: [drawn?.ring && (_jsx("div", { "aria-hidden": true, "data-testid": "tour-ring", className: styles.ring, style: { ...box(drawn.ring), pointerEvents: 'none' } })), _jsx("div", { "aria-live": "polite", children: drawn !== null && (_jsxs("div", { ref: cardRef, role: "dialog", "aria-labelledby": titleId, "data-testid": "tour-card", className: styles.card, style: {
                        position: 'absolute',
                        boxSizing: 'border-box',
                        left: placement?.left ?? 0,
                        top: placement?.top ?? 0,
                        maxWidth: drawn.layer.width - 2 * TOUR_SCREEN_EDGE,
                        pointerEvents: 'auto',
                        visibility: placement === null ? 'hidden' : undefined,
                    }, children: [_jsxs("div", { style: HEADING, children: [_jsx("h2", { id: titleId, "data-testid": "tour-card-title", className: styles.title, style: TITLE, children: drawn.card.title }), _jsx("button", { ref: closeRef, type: "button", "data-testid": "tour-close", "aria-label": words.close, className: styles.close, onClick: close, children: TOUR_CLOSE_MARK })] }), _jsx("p", { className: styles.body, children: drawn.card.body })] })) })] }));
};
// The element the layer is drawn into, put first in the one it is to be
// drawn in, so the card's close button comes first in the order the
// keyboard takes: React draws a portal's content after whatever the
// element it is drawn into holds. It has no box of its own. Made once
// drawn, so nothing is asked of a document while the page is drawn on a
// server.
const useFirstIn = (container) => {
    const [first, setFirst] = useState(null);
    useLayoutEffect(() => {
        const into = container === undefined ? document.body : container;
        if (into === null)
            return;
        const made = into.ownerDocument.createElement('div');
        made.style.display = 'contents';
        into.prepend(made);
        setFirst(made);
        return () => {
            made.remove();
            setFirst(null);
        };
    }, [container]);
    return first;
};
// THE TOUR, FOR REACT DOM: rendered once round the page, it gives the
// page its registry, registers the welcome on its own wrapper, which holds
// the page and so comes first in page order without a box of its own, and
// draws the card showing.
export const Tour = ({ welcome, onFailure, container, children, ...rest }) => {
    const { registry, welcomeRef, failed, fail } = useTourHost(welcome, onFailure);
    const into = useFirstIn(container);
    return (_jsxs(TourRegistryProvider, { value: registry, children: [_jsx("div", { ref: welcomeRef, style: { display: 'contents' }, children: children }), !failed &&
                into !== null &&
                createPortal(_jsx(TourBoundary, { onError: fail, children: _jsx(Layer, { ...rest, registry: registry, fail: fail }) }), into)] }));
};

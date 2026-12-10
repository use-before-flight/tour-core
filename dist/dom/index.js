import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useId, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { clipsInBrowser } from '../tour/clipsInBrowser.js';
import { revealInBrowser } from '../tour/revealInBrowser.js';
import { TourBoundary, tourLabels, useTourHost, useTourLayer, } from '../tour/useTour.js';
import { useTourPlacement } from '../tour/useTourFrame.js';
import { TOUR_SCREEN_EDGE } from '../tourPlacement.js';
import { TourRegistryProvider } from '../useTourItem.js';
export * from '../index.js';
// Over the whole window, whatever holds `Tour`, taking no press itself.
const LAYER = {
    position: 'fixed',
    inset: 0,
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
// THE CARD AND ITS RING, drawn into the page's body, fixed to the window,
// so no box that holds `Tour` clips them or stacks over them. The card
// takes presses; every other press passes by to the page. It is announced
// politely as it arrives, from a live region already on the page, and
// focus never moves.
const Layer = ({ styles, labels, registry, fail, ...rest }) => {
    const layerRef = useRef(null);
    const cardRef = useRef(null);
    const platform = useMemo(() => ({
        measureLayer: () => layerRef.current?.getBoundingClientRect() ?? null,
        clipsOf: clipsInBrowser,
        reveal: revealInBrowser,
        announce: () => { },
    }), []);
    const { display, next, skip } = useTourLayer({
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
    const percent = drawn === null ? 0 : Math.round(drawn.progress * 100);
    return (_jsxs("div", { ref: layerRef, "data-testid": "tour-layer", className: styles.layer, style: LAYER, children: [drawn?.ring && (_jsx("div", { "aria-hidden": true, "data-testid": "tour-ring", className: styles.ring, style: { ...box(drawn.ring), pointerEvents: 'none' } })), _jsx("div", { "aria-live": "polite", children: drawn !== null && (_jsxs("div", { ref: cardRef, role: "dialog", "aria-labelledby": titleId, "data-testid": "tour-card", className: styles.card, style: {
                        position: 'absolute',
                        boxSizing: 'border-box',
                        left: placement?.left ?? 0,
                        top: placement?.top ?? 0,
                        maxWidth: drawn.layer.width - 2 * TOUR_SCREEN_EDGE,
                        pointerEvents: 'auto',
                        visibility: placement === null ? 'hidden' : undefined,
                    }, children: [_jsx("div", { role: "progressbar", "aria-label": words.progress, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": percent, className: styles.progress, children: _jsx("div", { className: styles.progressBar, style: { width: `${percent}%` } }) }), _jsx("h2", { id: titleId, "data-testid": "tour-card-title", className: styles.title, children: drawn.card.title }), _jsx("p", { className: styles.body, children: drawn.card.body }), _jsxs("div", { className: styles.buttons, children: [_jsx("button", { type: "button", "data-testid": "tour-skip", className: styles.skip, onClick: skip, children: words.skip }), _jsx("button", { type: "button", "data-testid": "tour-got-it", className: styles.gotIt, onClick: next, children: words.gotIt })] })] })) })] }));
};
// THE TOUR, FOR REACT DOM: rendered once round the page, it gives the
// page its registry, registers the welcome on its own wrapper, which holds
// the page and so comes first in page order without a box of its own, and
// draws the card showing.
export const Tour = ({ welcome, onFailure, container, children, ...rest }) => {
    const { registry, welcomeRef, failed, fail } = useTourHost(welcome, onFailure);
    const into = container === undefined ? document.body : container;
    return (_jsxs(TourRegistryProvider, { value: registry, children: [_jsx("div", { ref: welcomeRef, style: { display: 'contents' }, children: children }), !failed &&
                into !== null &&
                createPortal(_jsx(TourBoundary, { onError: fail, children: _jsx(Layer, { ...rest, registry: registry, fail: fail }) }), into)] }));
};

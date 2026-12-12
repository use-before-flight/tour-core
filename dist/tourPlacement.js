// Between a card and what it rings.
export const TOUR_CARD_GAP = 12;
// How far the ring stands clear of its control on every side, inside the
// card's gap.
export const TOUR_RING_GROWTH = 4;
// Clear of the screen's edges, so a card never touches them.
export const TOUR_SCREEN_EDGE = 8;
const centred = (card, screen) => ({
    left: Math.max(TOUR_SCREEN_EDGE, (screen.width - card.width) / 2),
    top: Math.max(TOUR_SCREEN_EDGE, (screen.height - card.height) / 2),
});
// The smallest rectangle that holds both.
export const unionOf = (a, b) => {
    const left = Math.min(a.left, b.left);
    const top = Math.min(a.top, b.top);
    return {
        left,
        top,
        width: Math.max(a.left + a.width, b.left + b.width) - left,
        height: Math.max(a.top + a.height, b.top + b.height) - top,
    };
};
const clamp = (value, low, high) => Math.max(low, Math.min(value, high));
// Whether a card at this top lies wholly on the screen, top to bottom. A
// ring past the screen's top or foot, as one carried off by a pan can be,
// has no side the card can stand on, and the card stands in the middle.
const onScreen = (top, card, screen) => top >= TOUR_SCREEN_EDGE &&
    top + card.height <= screen.height - TOUR_SCREEN_EDGE;
const beside = (clear, ring, card, screen) => {
    const top = clamp(ring.top + ring.height / 2 - card.height / 2, TOUR_SCREEN_EDGE, screen.height - card.height - TOUR_SCREEN_EDGE);
    const left = clear.left - TOUR_CARD_GAP - card.width;
    if (left >= TOUR_SCREEN_EDGE)
        return { left, top };
    const right = clear.left + clear.width + TOUR_CARD_GAP;
    if (right + card.width <= screen.width - TOUR_SCREEN_EDGE) {
        return { left: right, top };
    }
    return null;
};
export const placeTourCard = ({ ring, around = null, card, screen, keepClear = null, }) => {
    if (ring === null)
        return centred(card, screen);
    const control = around ?? ring;
    if (keepClear !== null) {
        const placed = beside(unionOf(keepClear, control), ring, card, screen);
        if (placed !== null)
            return placed;
    }
    const left = clamp(ring.left + ring.width / 2 - card.width / 2, TOUR_SCREEN_EDGE, screen.width - card.width - TOUR_SCREEN_EDGE);
    const below = control.top + control.height + TOUR_CARD_GAP;
    if (onScreen(below, card, screen))
        return { left, top: below };
    const above = control.top - TOUR_CARD_GAP - card.height;
    if (onScreen(above, card, screen))
        return { left, top: above };
    const level = ring.top < screen.height && ring.top + ring.height > 0;
    return ((level ? beside(control, ring, card, screen) : null) ??
        centred(card, screen));
};

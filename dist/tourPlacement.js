// Between a card and what it rings.
export const TOUR_CARD_GAP = 12;
// How far the ring stands clear of its control on every side, inside the
// card's gap.
export const TOUR_RING_GROWTH = 4;
// Clear of the screen's edges, so a card never touches them.
export const TOUR_SCREEN_EDGE = 8;
const covers = (placed, card, ring) => placed.left < ring.left + ring.width &&
    ring.left < placed.left + card.width &&
    placed.top < ring.top + ring.height &&
    ring.top < placed.top + card.height;
const centred = (card, screen) => ({
    left: Math.max(TOUR_SCREEN_EDGE, (screen.width - card.width) / 2),
    top: Math.max(TOUR_SCREEN_EDGE, (screen.height - card.height) / 2),
});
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
export const placeTourCard = ({ ring, card, screen, keepClear = null, }) => {
    if (ring === null)
        return centred(card, screen);
    if (keepClear !== null) {
        const placed = beside(keepClear, ring, card, screen);
        if (placed !== null)
            return placed;
    }
    const left = clamp(ring.left + ring.width / 2 - card.width / 2, TOUR_SCREEN_EDGE, screen.width - card.width - TOUR_SCREEN_EDGE);
    const below = ring.top + ring.height + TOUR_CARD_GAP;
    if (onScreen(below, card, screen))
        return { left, top: below };
    const above = ring.top - TOUR_CARD_GAP - card.height;
    if (onScreen(above, card, screen))
        return { left, top: above };
    const middle = centred(card, screen);
    if (!covers(middle, card, ring))
        return middle;
    return beside(ring, ring, card, screen) ?? middle;
};

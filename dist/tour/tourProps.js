export const TOUR_LABELS = {
    close: 'Close',
};
// The close button's mark: the multiplication sign, which is in the
// application's own text font, where a cross such as ✕ usually is not and
// is drawn from a symbol font of another look on each platform.
export const TOUR_CLOSE_MARK = '×';
// How long `Tour` waits, once drawn, before it shows any card. A screen
// reader on the web announces only what arrives in a live region already
// on the page, and a card shown at once arrives with the layer that holds
// its region, so the first card would go unannounced.
export const TOUR_FIRST_CARD_DELAY = 500;

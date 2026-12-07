// WHEN A CONDUCTOR LOOKS, AND WHEN IT SHOWS. A control comes into sight
// as the user scrolls, or as a panel slides in, with nothing registering
// and the record unchanged, so a conductor looks on a timer while any
// registered card is unseen (`anyUnseen`). And it shows the first due
// card only once its control has stood still, so no card appears while
// the page is still moving.
// How often a conductor looks while no card shows and a card is unseen.
export const TOUR_LOOK_MS = 100;
// How long the first due card's control stands still before it shows.
export const TOUR_STILL_MS = 200;
const sameRect = (a, b) => a === null || b === null
    ? a === b
    : Math.round(a.left) === Math.round(b.left) &&
        Math.round(a.top) === Math.round(b.top) &&
        Math.round(a.width) === Math.round(b.width) &&
        Math.round(a.height) === Math.round(b.height);
// STILL: the first due card has rung the same rectangle, to the nearest
// point, for TOUR_STILL_MS. A conductor makes one and asks it at every
// look, with the cards due and the time; it starts again whenever the
// first due card or its rectangle changes. A card that rings nothing is
// still for as long as it stays first.
export const createTourStillness = () => {
    let first = null;
    return (due, now) => {
        const [card] = due;
        if (card === undefined) {
            first = null;
            return false;
        }
        if (first === null ||
            first.id !== card.card.id ||
            !sameRect(first.rect, card.rect)) {
            first = { id: card.card.id, rect: card.rect, since: now };
        }
        return now - first.since >= TOUR_STILL_MS;
    };
};

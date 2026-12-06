// Lower-case letters, digits and hyphens, so an id can be folded into a
// longer one (a server's list of seen ids, say) without escaping.
export const TOUR_CARD_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;
// Every way a set of cards breaks the rules the compiler cannot check,
// one sentence each, naming the card; none when they are sound.
export const tourCardFaults = (cards) => {
    const faults = [];
    const ids = new Set();
    for (const card of cards) {
        if (!TOUR_CARD_ID_PATTERN.test(card.id)) {
            faults.push(`Card "${card.id}" has an id that is not lower-case letters, digits and hyphens.`);
        }
        if (!Number.isInteger(card.revision) || card.revision < 1) {
            faults.push(`Card "${card.id}" has revision ${card.revision}, not a whole number from 1.`);
        }
        if (card.title.trim() === '') {
            faults.push(`Card "${card.id}" has no title.`);
        }
        if (card.body.trim() === '') {
            faults.push(`Card "${card.id}" has no words.`);
        }
        if (ids.has(card.id)) {
            faults.push(`Card "${card.id}" is declared more than once.`);
        }
        ids.add(card.id);
    }
    return faults;
};

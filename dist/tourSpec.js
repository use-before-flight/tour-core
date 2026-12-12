// Whether a value has a card's shape: for a value the compiler cannot
// see, such as an export of a module loaded while a test runs.
export const isTourCard = (value) => typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'revision' in value &&
    typeof value.revision === 'number' &&
    'title' in value &&
    typeof value.title === 'string' &&
    'body' in value &&
    typeof value.body === 'string' &&
    (!('when' in value) ||
        value.when === undefined ||
        typeof value.when === 'function');
// Lower-case letters, digits and hyphens, so an id can be folded into a
// longer one (a server's list of seen ids, say) without escaping.
export const TOUR_CARD_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;
// Every way a set of cards fails the rules the compiler cannot check,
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

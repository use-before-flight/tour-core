import { TOUR_CARD_ID_PATTERN } from './tourSpec.js';
const emptySeen = () => Object.create(null);
const isRevision = (value) => typeof value === 'number' && Number.isInteger(value) && value > 0;
// A RECORD FROM OUTSIDE — storage, or a host — kept entry by entry: an
// entry whose key is not a card id or whose value is not a revision is
// dropped, and the rest stand, so one bad entry shows the user one
// card again rather than every card. An entry for a card no longer
// declared is kept, and ignored.
export const readTourSeen = (raw) => {
    const seen = emptySeen();
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
        return seen;
    }
    for (const [id, revision] of Object.entries(raw)) {
        if (TOUR_CARD_ID_PATTERN.test(id) && isRevision(revision)) {
            seen[id] = revision;
        }
    }
    return seen;
};
// Unseen: never seen, or seen at a lower revision than the card's own.
export const isUnseen = (card, seen) => {
    const revision = Object.prototype.hasOwnProperty.call(seen, card.id)
        ? seen[card.id]
        : undefined;
    return revision === undefined || revision < card.revision;
};
// The entries that mark cards seen, at their revisions: one card for
// Got it, every due card for Skip.
export const cardsSeen = (cards) => {
    const seen = emptySeen();
    for (const card of cards)
        seen[card.id] = card.revision;
    return seen;
};
// A newcomer has seen nothing.
export const isNewcomer = (seen) => Object.keys(seen).length === 0;

import { isUnseen } from './tourRecord.js';
import { hasSize, isInSight } from './tourSight.js';
// WHICH CARDS ARE DUE, AND IN WHAT ORDER. Due: unseen, its condition, if
// it has one, holds, and its control is in sight, by the application's
// measure of sight. In page order: the order the page draws its
// elements, an element before everything inside it, so no card states a
// position.
// The bit `compareDocumentPosition` sets when the other element comes
// after this one, whether inside it or past its end. The same in a
// browser and in React Native.
const FOLLOWING = 4;
// What a card rings, measured now: null when it rings nothing, or when
// what it measures is not there.
export const ringRect = (item) => {
    if (item.ring === 'nothing')
        return null;
    if (item.ring === 'element')
        return item.element.getBoundingClientRect();
    return item.ring();
};
const isWanted = (card, seen) => isUnseen(card, seen) && (card.when === undefined || card.when(seen));
// The whole rectangle an item rings while it is in sight, null while it
// rings nothing (which has no part to see, so counts as in sight for as
// long as it is registered), and undefined while it is out of sight. A
// control with no size is not measured, since it can never be in sight,
// and a hidden control stays unseen, so is asked after at every look.
const sighted = (item, sight) => {
    if (item.ring === 'nothing')
        return { item, rect: null };
    const rect = ringRect(item);
    if (rect === null || !hasSize(rect))
        return undefined;
    if (!isInSight(rect, sight(item, rect)))
        return undefined;
    return { item, rect };
};
const pageOrder = (a, b) => {
    if (a === b)
        return 0;
    return a.compareDocumentPosition(b) & FOLLOWING ? -1 : 1;
};
// THE DUE CARDS, in page order, one for each id: a control drawn twice
// declares one card, placed and ringed by whichever of its registrations
// in sight comes first in the page. Only those in sight are ordered, so a
// long list's rows out of sight cost a measure each and no comparisons.
export const dueCards = (items, seen, sight) => {
    const inSight = [];
    for (const item of items) {
        if (!isWanted(item.card, seen))
            continue;
        const found = sighted(item, sight);
        if (found !== undefined)
            inSight.push(found);
    }
    inSight.sort((a, b) => pageOrder(a.item.element, b.item.element));
    const ids = new Set();
    const due = [];
    for (const { item, rect } of inSight) {
        if (ids.has(item.card.id))
            continue;
        ids.add(item.card.id);
        due.push({ card: item.card, rect });
    }
    return due;
};
// WHAT A SHOWING CARD RINGS NOW, by its id: the whole rectangle; null
// when it rings nothing; and undefined when none of its registrations is
// in sight, so the card has gone with its control, or out of sight.
export const showingRect = (items, id, sight) => {
    let first;
    for (const item of items) {
        if (item.card.id !== id)
            continue;
        const found = sighted(item, sight);
        if (found === undefined)
            continue;
        if (first === undefined || pageOrder(item.element, first.item.element) < 0)
            first = found;
    }
    return first === undefined ? undefined : first.rect;
};
// WHETHER ANY CARD REGISTERED IS UNSEEN and its condition holds, in sight
// or not: while one is, a conductor keeps looking, because its control
// may come into sight without anything registering or the record
// changing.
export const anyUnseen = (items, seen) => items.some(({ card }) => isWanted(card, seen));

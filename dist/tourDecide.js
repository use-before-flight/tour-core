const STAY = { kind: 'stay' };
const showFirst = (due, passed, marks) => {
    const [first] = due;
    return first === undefined
        ? { kind: 'end', marks }
        : {
            kind: 'show',
            showing: { card: first, passed, count: passed + due.length },
            marks,
        };
};
export const decideTour = (showing, due, event) => {
    if (showing === null) {
        return event === 'look' && due.length > 0 ? showFirst(due, 0, []) : STAY;
    }
    const id = showing.card.id;
    if (event === 'look') {
        return due.some((card) => card.id === id)
            ? STAY
            : showFirst(due, showing.passed, []);
    }
    if (event === 'next') {
        return showFirst(due.filter((card) => card.id !== id), showing.passed + 1, [showing.card]);
    }
    return {
        kind: 'end',
        marks: [showing.card, ...due.filter((card) => card.id !== id)],
    };
};
// How far through the tour the card showing is, from just above 0 to 1:
// the cards shown so far, this one included, over those and the cards due
// after it.
export const tourProgress = (showing) => (showing.passed + 1) / showing.count;
// The last card's Got it ends the tour.
export const isLastCard = (showing) => showing.passed + 1 >= showing.count;

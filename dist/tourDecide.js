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
export const decideTour = (tour, due, event) => {
    if (tour === null || !('card' in tour)) {
        if (event !== 'look')
            return STAY;
        if (tour !== null)
            return showFirst(due, tour.passed, []);
        return due.length > 0 ? showFirst(due, 0, []) : STAY;
    }
    const id = tour.card.id;
    if (event === 'look') {
        if (due.some((card) => card.id === id))
            return STAY;
        return due.length > 0
            ? { kind: 'withdraw', between: { passed: tour.passed }, marks: [] }
            : { kind: 'end', marks: [] };
    }
    if (event === 'next') {
        return showFirst(due.filter((card) => card.id !== id), tour.passed + 1, [tour.card]);
    }
    return {
        kind: 'end',
        marks: [tour.card, ...due.filter((card) => card.id !== id)],
    };
};
// How far through the tour the card showing is, from just above 0 to 1:
// the cards shown so far, this one included, over those and the cards due
// after it.
export const tourProgress = (showing) => (showing.passed + 1) / showing.count;
// The last card's Next ends the tour.
export const isLastCard = (showing) => showing.passed + 1 >= showing.count;

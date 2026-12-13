const STAY = { kind: 'stay' };
const showFirst = (due, marks) => {
    const [first] = due;
    return first === undefined
        ? { kind: 'end', marks }
        : { kind: 'show', showing: { card: first }, marks };
};
export const decideTour = (showing, due, event) => {
    if (showing === null) {
        return event === 'look' && due.length > 0 ? showFirst(due, []) : STAY;
    }
    const id = showing.card.id;
    if (event === 'look') {
        return due.some((card) => card.id === id) ? STAY : showFirst(due, []);
    }
    return showFirst(due.filter((card) => card.id !== id), [showing.card]);
};

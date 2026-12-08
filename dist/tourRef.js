import { useCallback, useState } from 'react';
export const useRegisteringRef = (register) => {
    const [held] = useState(() => new Set());
    return useCallback((element) => {
        if (element === null) {
            for (const unregister of [...held])
                unregister();
            return undefined;
        }
        if (register === null)
            return undefined;
        const registered = register(element);
        const unregister = () => {
            if (held.delete(unregister))
                registered();
        };
        held.add(unregister);
        return unregister;
    }, [held, register]);
};
const merges = { next: new WeakMap() };
const merge = (refs) => (element) => {
    if (element === null) {
        for (const ref of refs)
            ref(null);
        return undefined;
    }
    const undo = refs.map((ref) => {
        const cleanup = ref(element);
        return typeof cleanup === 'function' ? cleanup : () => ref(null);
    });
    return () => {
        for (const each of undo)
            each();
    };
};
// ONE ELEMENT FOR SEVERAL REFS, such as a scroll view that is both a
// clipping box and a control with a card of its own. Hands the element to
// each, and answers the way to undo them all: each one's own, or the ref
// handed null for one that answered none. The same refs, in the same
// order, merge to the same ref, so a merge made while drawing does not
// make React unregister and register the element again at every drawing.
export const mergeTourRefs = (...refs) => {
    let node = merges;
    for (const ref of refs) {
        let next = node.next.get(ref);
        if (next === undefined) {
            next = { next: new WeakMap() };
            node.next.set(ref, next);
        }
        node = next;
    }
    node.merged ??= merge(refs);
    return node.merged;
};

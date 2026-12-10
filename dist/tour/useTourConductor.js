import { useCallback, useEffect, useLayoutEffect, useRef, useState, } from 'react';
import { decideTour } from '../tourDecide.js';
import { dueCards } from '../tourDue.js';
import { cardsSeen, isUnseen } from '../tourRecord.js';
// THE CONDUCTOR: what shows, from the registry and the record. It looks
// as it mounts, on the frame after the registry changes, so a page's
// registrations count once and a ref React takes away and hands back in
// one commit is still there, and whenever the record changes, so a card
// marked seen elsewhere is withdrawn. Got it and Skip decide at once.
//
// What Got it and Skip mark counts at once, before the application hands
// the record back, so a look in between does not show a card again; it is
// forgotten once the record holds it.
//
// Whatever throws, the application's own callbacks included, is handed
// to `fail`: a look runs on a frame, outside React, where no error
// boundary catches it.
export const useTourConductor = (options) => {
    const { registry, seen } = options;
    const [showing, setShowing] = useState(null);
    const shown = useRef(null);
    const marked = useRef({});
    const latest = useRef(options);
    useLayoutEffect(() => {
        latest.current = options;
    });
    const decide = useCallback((event) => {
        const { seen: record, onSeen, onShowing, fail } = latest.current;
        try {
            const due = dueCards(registry.items(), { ...record, ...marked.current });
            const decision = decideTour(shown.current, due.map(({ card }) => card), event);
            if (decision.kind !== 'stay') {
                shown.current = decision.kind === 'show' ? decision.showing : null;
                setShowing(shown.current);
                if (decision.marks.length > 0) {
                    const entries = cardsSeen(decision.marks);
                    Object.assign(marked.current, entries);
                    onSeen(entries);
                }
            }
            onShowing?.(shown.current);
        }
        catch (error) {
            fail(error);
        }
    }, [registry]);
    const look = useCallback(() => decide('look'), [decide]);
    const next = useCallback(() => decide('next'), [decide]);
    const skip = useCallback(() => decide('skip'), [decide]);
    useEffect(() => {
        for (const [id, revision] of Object.entries(marked.current)) {
            if (!isUnseen({ id, revision }, seen))
                delete marked.current[id];
        }
        look();
    }, [seen, look]);
    useEffect(() => {
        let frame = null;
        const stop = registry.subscribe(() => {
            frame ??= requestAnimationFrame(() => {
                frame = null;
                look();
            });
        });
        return () => {
            stop();
            if (frame !== null)
                cancelAnimationFrame(frame);
        };
    }, [registry, look]);
    // A host that follows what shows hears that nothing does as the tour
    // goes, whether it is unmounted or has failed.
    useEffect(() => () => {
        if (shown.current !== null)
            latest.current.onShowing?.(null);
    }, []);
    return { showing, look, next, skip };
};

// ONCE REACT HAS FINISHED DRAWING: in a microtask, which runs once the
// task that drew the page is done. React draws in one task, taking refs
// from their elements and then handing refs to elements, save in a view
// transition, where it may hand them back up to half a second later.
export const afterDrawing = (callback) => {
    queueMicrotask(callback);
};
// THE ENTRIES WHOSE ELEMENT IS ON THE PAGE, forgetting the rest. React
// tells a ref nothing as it removes content it had already hidden (an
// Activity set hidden, a Suspense boundary showing its fallback again),
// and a ref handed on by a function that answers nothing keeps an element
// it is handed null for while hidden, which is still on the page; so an
// element can leave with no one to unregister it.
const onPage = (entries) => {
    const kept = [];
    for (const entry of entries) {
        if (entry.element.isConnected)
            kept.push(entry);
        else
            entries.delete(entry);
    }
    return kept;
};
export const createTourRegistry = () => {
    const items = new Set();
    // One entry a registration, so an element named twice stays a box until
    // both have gone.
    const boxes = new Set();
    // One entry a registration, as for boxes.
    const layers = new Set();
    const listeners = new Set();
    let version = 0;
    // LISTENERS HEAR ONCE REACT HAS FINISHED DRAWING, once for however many
    // changes: React hands a box's or a layer's ref its element after the
    // refs of the controls inside it, so a listener told at once would look
    // at a control without the box that cuts it off. They are told two
    // microtasks after a change, so that every ref React took away in the
    // task that made it, in a second drawing too, has let go first, a ref
    // letting go one microtask after React takes it. Only the latest change
    // tells, so a microtask that never runs (Jest's fake timers drop those
    // they hold as they are cleared) leaves the next change to tell, rather
    // than silencing the registry. A listener that throws does not keep the
    // rest from hearing: each is told, and then the first error is thrown,
    // outside React, where no error boundary catches it.
    const tell = () => {
        let failed = null;
        for (const listener of listeners) {
            try {
                listener();
            }
            catch (error) {
                failed ??= { error };
            }
        }
        if (failed !== null)
            throw failed.error;
    };
    const changed = () => {
        version += 1;
        const at = version;
        afterDrawing(() => {
            afterDrawing(() => {
                if (at === version)
                    tell();
            });
        });
    };
    // Answers the way to unregister an entry, once.
    const add = (entries, entry) => {
        entries.add(entry);
        changed();
        return () => {
            if (entries.delete(entry))
                changed();
        };
    };
    return {
        // Answers the way to unregister.
        register(item) {
            return add(items, item);
        },
        items() {
            return onPage(items);
        },
        // A CLIPPING BOX: a view that cuts off whatever of its content lies
        // outside it, such as a scroll view, for `clipSight`. Answers the way
        // to unregister.
        registerClipBox(element) {
            return add(boxes, { element });
        },
        clipBoxes() {
            return [...new Set(onPage(boxes).map((box) => box.element))];
        },
        // A LAYER: content drawn over the page, outside the boxes that hold it.
        // Answers the way to unregister.
        registerLayer(element) {
            return add(layers, { element });
        },
        layers() {
            return [...new Set(onPage(layers).map((layer) => layer.element))];
        },
        // Changes with every registration and unregistration, of a card, a
        // box or a layer; not as an entry is forgotten, which changes nothing
        // the registry answers, since it was left out from the moment its
        // element left the page.
        version() {
            return version;
        },
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
    };
};

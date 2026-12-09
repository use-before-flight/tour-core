// ONCE REACT HAS FINISHED DRAWING: in a microtask, which runs once the
// task that drew the page is done. React draws in one task, taking refs
// from their elements and then handing refs to elements, save in a view
// transition, where it may hand them back up to half a second later.
export const afterDrawing = (callback) => {
    queueMicrotask(callback);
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
    let telling = false;
    // LISTENERS HEAR ONCE REACT HAS FINISHED DRAWING, once for however many
    // changes: React hands a box's or a layer's ref its element after the
    // refs of the controls inside it, so a listener told at once would look
    // at a control without the box that cuts it off. A listener that throws
    // does not keep the rest from hearing: each is told, and then the first
    // error is thrown.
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
        if (telling)
            return;
        telling = true;
        afterDrawing(() => {
            telling = false;
            tell();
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
            return [...items];
        },
        // A CLIPPING BOX: a view that cuts off whatever of its content lies
        // outside it, such as a scroll view, for `clipSight`. Answers the way
        // to unregister.
        registerClipBox(element) {
            return add(boxes, { element });
        },
        clipBoxes() {
            return [...new Set([...boxes].map((box) => box.element))];
        },
        // A LAYER: content drawn over the page, outside the boxes that hold it.
        // Answers the way to unregister.
        registerLayer(element) {
            return add(layers, { element });
        },
        layers() {
            return [...new Set([...layers].map((layer) => layer.element))];
        },
        // Changes with every registration and unregistration, of a card, a
        // box or a layer.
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

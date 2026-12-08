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
    // LISTENERS HEAR ONCE REACT HAS FINISHED DRAWING, in a microtask, once
    // for however many changes: React attaches a box's or a layer's ref
    // after the refs of the controls inside it, and a ref passed on by a new
    // function at each drawing is handed null and then its element again. A
    // listener told at once would look at a control without the box that
    // cuts it off, or find a control gone that is still drawn.
    const changed = () => {
        version += 1;
        if (telling)
            return;
        telling = true;
        queueMicrotask(() => {
            telling = false;
            for (const listener of listeners)
                listener();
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

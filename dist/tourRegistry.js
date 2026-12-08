export const createTourRegistry = () => {
    const items = new Set();
    // One entry a registration, so an element named twice stays a box until
    // both have gone.
    const boxes = new Set();
    // One entry a registration, as for boxes.
    const layers = new Set();
    const listeners = new Set();
    let version = 0;
    const changed = () => {
        version += 1;
        for (const listener of listeners)
            listener();
    };
    return {
        // Answers the way to unregister.
        register(item) {
            items.add(item);
            changed();
            return () => {
                if (items.delete(item))
                    changed();
            };
        },
        items() {
            return [...items];
        },
        // A CLIPPING BOX: a view that cuts off whatever of its content lies
        // outside it, such as a scroll view, for `clipSight`. Not a change
        // listeners hear of: a box decides nothing until a conductor looks,
        // and it looks on its timer while any card is unseen. Answers the way
        // to unregister.
        registerClipBox(element) {
            const box = { element };
            boxes.add(box);
            return () => {
                boxes.delete(box);
            };
        },
        clipBoxes() {
            return [...new Set([...boxes].map((box) => box.element))];
        },
        // A LAYER: content drawn over the page, outside the boxes that hold it.
        // Like a box, not a change listeners hear of. Answers the way to
        // unregister.
        registerLayer(element) {
            const layer = { element };
            layers.add(layer);
            return () => {
                layers.delete(layer);
            };
        },
        layers() {
            return [...new Set([...layers].map((layer) => layer.element))];
        },
        // Changes with every registration and unregistration of a card.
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

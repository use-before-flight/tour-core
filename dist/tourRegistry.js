export const createTourRegistry = () => {
    const items = new Set();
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
        // Changes with every registration and unregistration.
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

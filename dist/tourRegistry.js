// LISTENERS ARE TOLD AT ONCE, on each change, from inside React's commit,
// so a listener that looks at the registry should look on the next frame
// rather than inside the call: React takes a ref from its element and
// hands it back within one commit when the ref's function has changed, so
// a look inside the call would see that card as gone. Each listener is
// told though another throws, and then the first error is thrown.
export const createTourRegistry = () => {
    const items = new Set();
    const listeners = new Set();
    let version = 0;
    const changed = () => {
        version += 1;
        let failed = null;
        for (const listener of [...listeners]) {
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
    return {
        // Answers the way to unregister, which does something only once.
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

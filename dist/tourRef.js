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

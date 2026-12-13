import { useCallback, useState } from 'react';
export const useRegisteringRef = (register) => {
    const [held] = useState(() => new Set());
    return useCallback((element) => {
        if (element === null) {
            for (const unregister of held)
                unregister();
            held.clear();
            return undefined;
        }
        if (register === null)
            return undefined;
        const unregister = register(element);
        held.add(unregister);
        return () => {
            if (held.delete(unregister))
                unregister();
        };
    }, [held, register]);
};

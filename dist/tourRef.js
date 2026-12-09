import { useCallback, useState } from 'react';
import { afterDrawing } from './tourRegistry.js';
const createHold = () => {
    const held = new Map();
    // Only the latest call settles, for every element in doubt, so a
    // microtask that never runs leaves the next call to settle.
    let calls = 0;
    const settle = () => {
        calls += 1;
        const call = calls;
        afterDrawing(() => {
            if (call !== calls)
                return;
            for (const [element, holding] of held) {
                if (holding.doubt === 'gone' ||
                    (holding.doubt === 'unsure' && !element.isConnected)) {
                    held.delete(element);
                    holding.unregister();
                }
                else {
                    holding.doubt = 'none';
                }
            }
        });
    };
    return (register, element) => {
        if (element === null) {
            for (const holding of held.values()) {
                if (holding.doubt === 'none')
                    holding.doubt = 'unsure';
            }
            settle();
            return undefined;
        }
        const holding = held.get(element);
        if (holding !== undefined && holding.register === register) {
            holding.doubt = 'none';
            return holding.letGo;
        }
        // Registered for a card this ref no longer declares.
        if (holding !== undefined) {
            held.delete(element);
            holding.unregister();
        }
        if (register === null)
            return undefined;
        const next = {
            register,
            unregister: register(element),
            letGo: () => {
                if (held.get(element) !== next)
                    return;
                next.doubt = 'gone';
                settle();
            },
            doubt: 'none',
        };
        held.set(element, next);
        return next.letGo;
    };
};
export const useRegisteringRef = (register) => {
    const [hold] = useState(createHold);
    return useCallback((element) => hold(register, element), [hold, register]);
};

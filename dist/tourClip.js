import { useCallback, useRef } from 'react';
import { overlap, windowSight } from './tourSight.js';
import { useTourRegistry } from './useTourItem.js';
// A BOX THAT CUTS OFF WHAT LIES OUTSIDE IT, such as a scroll view:
//
//   <TourClipBox>{(ref) => <ScrollView ref={ref}>…</ScrollView>}</TourClipBox>
//
// A component that hands its child a ref, rather than a hook, so that a
// class component can name its box too. The ref keeps nothing for React to
// call on its way out, and unregisters when handed nothing, so it still
// works wrapped in another function that hands the element on and answers
// nothing. With no registry above it, it does nothing.
export const TourClipBox = ({ children }) => {
    const registry = useTourRegistry();
    const unregister = useRef(null);
    const ref = useCallback((element) => {
        unregister.current?.();
        unregister.current =
            registry === null || element === null
                ? null
                : registry.registerClipBox(element);
    }, [registry]);
    return children(ref);
};
// Node.DOCUMENT_POSITION_CONTAINED_BY, which React Native answers too.
const CONTAINED_BY = 16;
const encloses = (box, part) => part.left >= box.left &&
    part.top >= box.top &&
    part.left + part.width <= box.left + box.width &&
    part.top + part.height <= box.top + box.height;
// THE PART INSIDE THE WINDOW AND EVERY CLIPPING BOX THAT HOLDS THE
// CONTROL: the measure of sight for an application that names its boxes,
// given `registry.clipBoxes()`. It sees nothing drawn over a control, so
// it suits an application where nothing is but what the application does
// not look through, such as its dialogs.
//
// It measures the boxes as it is made, so make one for each look, and
// for each call of `showingRect`. A box
// that already encloses what is in sight of a control cannot cut it, so
// only the others are asked whether they hold it.
export const clipSight = (screen, boxes) => {
    const inWindow = windowSight(screen);
    const measured = boxes.map((element) => ({
        element,
        rect: element.getBoundingClientRect(),
    }));
    return (item, rect) => {
        let part = inWindow(item, rect);
        for (const box of measured) {
            if (part === null)
                return null;
            if (encloses(box.rect, part))
                continue;
            if (box.element.compareDocumentPosition(item.element) & CONTAINED_BY) {
                part = overlap(part, box.rect);
            }
        }
        return part;
    };
};

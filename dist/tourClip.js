import { createContext, createElement, useCallback, useContext, useMemo, useRef, } from 'react';
import { overlap, windowSight } from './tourSight.js';
// CLIPPING BOXES, NAMED BY THE APPLICATION: for a platform that can
// measure a view but cannot say what is drawn on top of it (React Native
// can't), the boxes that cut off what lies outside them are what hide a
// control inside the window. The application wraps each one that holds a
// control with a card, and every control registered inside it knows the
// box, and the boxes round that.
const TourClipContext = createContext(null);
export const useTourClip = () => useContext(TourClipContext);
// A BOX THAT CUTS OFF WHAT LIES OUTSIDE IT, such as a scroll view:
//
//   <TourClipBox>{(ref) => <ScrollView ref={ref}>…</ScrollView>}</TourClipBox>
//
// A component that hands its child a ref, rather than a hook, so that a
// class component can name its box too.
export const TourClipBox = ({ children }) => {
    const outer = useContext(TourClipContext);
    const element = useRef(null);
    const clip = useMemo(() => ({
        rect: () => element.current?.getBoundingClientRect() ?? null,
        outer,
    }), [outer]);
    const ref = useCallback((drawn) => {
        element.current = drawn;
    }, []);
    return createElement(TourClipContext.Provider, { value: clip }, children(ref));
};
// NO BOX ROUND WHAT IT HOLDS, for content drawn through a portal outside
// its box's element though inside the box in React: a menu's panel, say.
// Without it, that content would be measured against a box that does not
// hold it.
export const TourUnclipped = ({ children }) => createElement(TourClipContext.Provider, { value: null }, children);
// THE PART INSIDE THE WINDOW AND EVERY CLIPPING BOX ROUND THE CONTROL: the
// measure of sight for an application that names its boxes. It sees
// nothing drawn over a control, so it suits an application where nothing
// is, outside the dialogs a tour waits out. A box whose element is not
// drawn yet cuts off nothing.
export const clipSight = (screen) => {
    const inWindow = windowSight(screen);
    return (item, rect) => {
        let part = inWindow(item, rect);
        for (let clip = item.clip; clip !== null && part !== null; clip = clip.outer) {
            const box = clip.rect();
            if (box !== null)
                part = overlap(part, box);
        }
        return part;
    };
};

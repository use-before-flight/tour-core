// How much of a control must be in sight, in points (CSS pixels on the
// web), across and down: the smallest touch target Apple recommends. A
// sliver along the window's edge is not enough to start a card whose
// ring the user cannot see.
export const TOUR_IN_SIGHT = 44;
// What measuring can lose. A browser answers the window's size in whole
// pixels and places elements at fractions of one, so a control flush with
// the window's right edge or foot can reach up to a pixel past it; and
// finding a part by taking one edge from another loses a hair more. So a
// part counts while it falls short by less than a point, and 43 points of
// a large control still do not.
const ROUNDING = 1;
// IN SIGHT: at least 44 points of it across and 44 down, or all of it in
// a direction where it is smaller. A control with neither width nor
// height (a browser's element that is not displayed) is never in sight.
export const isInSight = (rect, part) => part !== null &&
    (rect.width > 0 || rect.height > 0) &&
    part.width + ROUNDING > Math.min(TOUR_IN_SIGHT, rect.width) &&
    part.height + ROUNDING > Math.min(TOUR_IN_SIGHT, rect.height);
// Where two rectangles overlap; null when they do not touch.
export const overlap = (a, b) => {
    const left = Math.max(a.left, b.left);
    const top = Math.max(a.top, b.top);
    const right = Math.min(a.left + a.width, b.left + b.width);
    const bottom = Math.min(a.top + a.height, b.top + b.height);
    if (right < left || bottom < top)
        return null;
    return { left, top, width: right - left, height: bottom - top };
};
// THE PART INSIDE THE WINDOW, the simplest measure: for an application
// where nothing but the window's edge hides a control, and the start of
// one that measures more. `screen` is the window's size: the whole
// screen, unless the application has a window of its own on it; on the
// web, the layout viewport, which a browser measures its elements in.
// Not the visual viewport, which a pinch-zoom moves about inside the
// layout viewport, while this window starts at its top left.
//
// Its width and height are read by name, because a DOMRect and the
// screen answer them through getters, which a spread does not copy, and
// an object's own left or top is no part of a size.
export const windowSight = (screen) => (_item, rect) => overlap(rect, {
    left: 0,
    top: 0,
    width: screen.width,
    height: screen.height,
});

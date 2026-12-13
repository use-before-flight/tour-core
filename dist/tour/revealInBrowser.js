import { TOUR_CARD_GAP } from '../tourPlacement.js';
import { holdersInBrowser, isElement } from './clipsInBrowser.js';
// An overflow a user can scroll. A box that hides its overflow is scrolled
// by script alone, as a carousel pages its slides, and is left as it is: a
// control it hides waits for the user to bring it in.
const USER_SCROLLS = /\b(?:auto|scroll|overlay)\b/;
// The viewport takes the root's overflow, or the body's where the root's is
// visible, and a user scrolls it unless it is hidden.
const HIDDEN = /\b(?:hidden|clip)\b/;
// A length the browser computed, in pixels, or a percentage of `whole`;
// none where it computed none, as for `auto`.
const pixels = (length, whole = 0) => {
    const value = parseFloat(length);
    if (!Number.isFinite(value))
        return 0;
    return length.trim().endsWith('%') ? (value * whole) / 100 : value;
};
const track = (scrolls, at, room, backwards) => scrolls && room > 1
    ? { at, low: backwards ? -room : 0, high: backwards ? 0 : room }
    : null;
const padded = (port, style) => {
    const side = (name, whole) => pixels(style.getPropertyValue(`scroll-padding-${name}`), whole);
    const top = side('top', port.height);
    const left = side('left', port.width);
    return {
        left: port.left + left,
        top: port.top + top,
        width: port.width - left - side('right', port.width),
        height: port.height - top - side('bottom', port.height),
    };
};
const boxScroller = (node, style, behavior) => {
    const rect = node.getBoundingClientRect();
    const backwards = style.direction === 'rtl';
    return {
        port: padded({
            left: rect.left + node.clientLeft,
            top: rect.top + node.clientTop,
            width: node.clientWidth,
            height: node.clientHeight,
        }, style),
        across: track(USER_SCROLLS.test(style.overflowX), node.scrollLeft, node.scrollWidth - node.clientWidth, backwards),
        down: track(USER_SCROLLS.test(style.overflowY), node.scrollTop, node.scrollHeight - node.clientHeight, false),
        scrollBy: (left, top) => node.scrollBy({ left, top, behavior }),
    };
};
const windowScroller = (page, view, behavior) => {
    const root = page.documentElement;
    const scrolling = page.scrollingElement ?? root;
    const own = view.getComputedStyle(root);
    const body = page.body === null ? null : view.getComputedStyle(page.body);
    const overflow = (axis) => own[axis] === '' || own[axis] === 'visible'
        ? (body?.[axis] ?? '')
        : own[axis];
    return {
        port: padded({ left: 0, top: 0, width: root.clientWidth, height: root.clientHeight }, own),
        across: track(!HIDDEN.test(overflow('overflowX')), view.scrollX, scrolling.scrollWidth - root.clientWidth, own.direction === 'rtl'),
        down: track(!HIDDEN.test(overflow('overflowY')), view.scrollY, scrolling.scrollHeight - root.clientHeight, false),
        scrollBy: (left, top) => view.scrollBy({ left, top, behavior }),
    };
};
// How far to scroll a box along one axis so a span comes into view with
// its margins to spare: not at all while it is in view so, nor while,
// longer than the box with its margins, its start lies in the box;
// otherwise by as little as brings it in, or its start, if it is longer.
const shift = (start, length, before, after, boxStart, boxLength) => {
    const from = start - before;
    const to = start + length + after;
    const boxEnd = boxStart + boxLength;
    if (to - from > boxLength) {
        return start >= boxStart && start < boxEnd ? 0 : from - boxStart;
    }
    if (from < boxStart)
        return from - boxStart;
    return to > boxEnd ? to - boxEnd : 0;
};
const move = (on, wanted) => on === null ? 0 : Math.max(on.low, Math.min(on.at + wanted, on.high)) - on.at;
// A BROWSER'S CONTROL SCROLLED INTO VIEW, as far as a user could scroll it
// there, by every box that holds it that a user can scroll, the innermost
// first, and then the window, each by as little as brings it in with the
// card's gap to spare: on each side, the larger of the gap and the
// control's own scroll margin, which an application sets where what a user
// takes hold of reaches past the control's box. A control longer than a
// box is not scrolled while its start is in view, and otherwise its start
// is brought in. Each scroll moves the control within the boxes round it,
// so what it rings is moved by as much before the next is asked, as an
// animated scroll has not yet moved it. Animated unless the user has asked
// for less motion; a browser that cannot scroll a box, such as a test's
// DOM, leaves it.
export const revealInBrowser = (element) => {
    if (!isElement(element))
        return;
    const page = element.ownerDocument;
    const view = page.defaultView;
    if (view === null)
        return;
    const still = view.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    const behavior = still ? 'instant' : 'smooth';
    const own = view.getComputedStyle(element);
    const margin = (side) => Math.max(TOUR_CARD_GAP, pixels(own.getPropertyValue(`scroll-margin-${side}`)));
    const { boxes, fixed } = holdersInBrowser(element, view);
    // Each box round the control holds it; only those a user can scroll are
    // measured.
    const scrollers = boxes
        .filter(({ node, style }) => typeof node.scrollBy === 'function' &&
        (USER_SCROLLS.test(style.overflowX) ||
            USER_SCROLLS.test(style.overflowY)))
        .map(({ node, style }) => boxScroller(node, style, behavior));
    if (!fixed && typeof view.scrollBy === 'function') {
        scrollers.push(windowScroller(page, view, behavior));
    }
    const measured = element.getBoundingClientRect();
    let rect = {
        left: measured.left,
        top: measured.top,
        width: measured.width,
        height: measured.height,
    };
    for (const { port, across, down, scrollBy } of scrollers) {
        const dx = move(across, shift(rect.left, rect.width, margin('left'), margin('right'), port.left, port.width));
        const dy = move(down, shift(rect.top, rect.height, margin('top'), margin('bottom'), port.top, port.height));
        if (dx === 0 && dy === 0)
            continue;
        scrollBy(dx, dy);
        rect = { ...rect, left: rect.left - dx, top: rect.top - dy };
    }
};

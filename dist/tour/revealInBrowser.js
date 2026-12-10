const isRevealable = (element) => 'scrollIntoView' in element && typeof element.scrollIntoView === 'function';
// A BROWSER'S ELEMENT SCROLLS ITSELF INTO VIEW, through every box that
// holds it, by as little as brings it in, and not at all if it is in view.
// The browser's own animation, unless the user has asked for less motion.
export const revealInBrowser = (element) => {
    if (!isRevealable(element))
        return;
    const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    element.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
        behavior: still ? 'auto' : 'smooth',
    });
};

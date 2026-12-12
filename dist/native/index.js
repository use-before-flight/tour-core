import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useId, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, View, } from 'react-native';
import { clipsInBrowser } from '../tour/clipsInBrowser.js';
import { openedInBrowser } from '../tour/openedInBrowser.js';
import { revealInBrowser } from '../tour/revealInBrowser.js';
import { useTourFocus } from '../tour/useTourFocus.js';
import { TOUR_CLOSE_MARK } from '../tour/tourProps.js';
import { TourBoundary, tourLabels, useTourHost, useTourLayer, } from '../tour/useTour.js';
import { useTourPlacement } from '../tour/useTourFrame.js';
import { TOUR_SCREEN_EDGE } from '../tourPlacement.js';
import { TourRegistryProvider } from '../useTourItem.js';
import { revealInScrollViews, scrollViewsHolding, } from './revealInScrollViews.js';
export * from '../index.js';
// Made with StyleSheet.create, because react-native-web draws a view that
// lets presses pass by it to the page only from a style made so: `box-none`
// has no CSS of its own, and in a style written straight onto the element
// it is dropped, and the layer takes every press.
const FIXED = StyleSheet.create({
    fill: { flex: 1 },
    // Over the page, though drawn before it; laid under the application's
    // `layer` style, which may raise it further.
    raised: { zIndex: 1 },
    // Over the whole of `Tour`, taking no press itself. A ring or card
    // reaching past its edge is cut there, so on the web it gives no box
    // round `Tour` more to scroll; and focus returned to it draws no ring
    // round the window.
    layer: {
        ...StyleSheet.absoluteFill,
        overflow: 'hidden',
        outlineWidth: 0,
        pointerEvents: 'box-none',
    },
    ring: { pointerEvents: 'none' },
    // The title, with the close button at its end on the line of its first
    // words, however tall the application makes the button to be easy to
    // press.
    heading: { flexDirection: 'row', alignItems: 'baseline' },
    title: { flexGrow: 1, flexShrink: 1 },
});
const box = (rect) => ({
    position: 'absolute',
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
});
// On the web, react-native-web draws a browser's elements, which scroll
// themselves into view and report every box's overflow; elsewhere the
// scroll views that hold the control are walked.
const reveal = (element) => {
    if (Platform.OS === 'web')
        revealInBrowser(element);
    else
        revealInScrollViews(element);
};
const clipsOf = (element) => Platform.OS === 'web' ? clipsInBrowser(element) : scrollViewsHolding(element);
// On the web, react-native-web hands a view's `aria-expanded` and
// `aria-controls` to the browser's element; on iOS, React Native gives no
// way to read what a control has open.
const openedBy = (element) => Platform.OS === 'web' ? openedInBrowser(element) : [];
// iOS reads this; react-native-web's does nothing, and the card's live
// region is announced instead.
const announce = (card) => {
    AccessibilityInfo.announceForAccessibility(`${card.title}. ${card.body}`);
};
const CloseButton = ({ name, styles, onPress, ref }) => {
    const [hovered, setHovered] = useState(false);
    return (_jsx(Pressable, { ref: ref, role: "button", "aria-label": name, testID: "tour-close", onPress: onPress, onHoverIn: () => setHovered(true), onHoverOut: () => setHovered(false), style: ({ pressed }) => [
            styles.close,
            hovered && styles.closeHovered,
            pressed && styles.closePressed,
        ], children: ({ pressed }) => (_jsx(Text, { style: [
                styles.closeMark,
                hovered && styles.closeMarkHovered,
                pressed && styles.closeMarkPressed,
            ], children: TOUR_CLOSE_MARK })) }));
};
// THE CARD AND ITS RING, over the page and under anything drawn in a
// window of its own, such as a Modal. The card takes presses; every other
// press passes by to the page. It is announced politely as it arrives,
// and on the web takes focus as it arrives only while nothing has it.
const Layer = ({ styles, labels, registry, fail, ...rest }) => {
    const layerRef = useRef(null);
    const cardRef = useRef(null);
    const platform = useMemo(() => ({
        measureLayer: () => layerRef.current?.getBoundingClientRect() ?? null,
        clipsOf,
        openedBy,
        reveal,
        announce,
    }), []);
    const { display, close } = useTourLayer({
        ...rest,
        registry,
        fail,
        platform,
    });
    const measureCard = useCallback(() => {
        const card = cardRef.current?.getBoundingClientRect();
        return card === undefined
            ? null
            : { width: card.width, height: card.height };
    }, []);
    const placement = useTourPlacement(display, measureCard);
    const titleId = useId();
    const words = tourLabels(labels);
    const drawn = display?.onScreen === true ? display : null;
    // React Native on iOS says nothing of where VoiceOver is, so focus is
    // moved on the web alone.
    const closeRef = useRef(null);
    useTourFocus({
        layerRef,
        closeRef,
        showing: display?.card.id ?? null,
        drawn: drawn?.card.id ?? null,
        placed: placement !== null,
        enabled: Platform.OS === 'web',
    });
    return (_jsxs(View, { ref: layerRef, tabIndex: -1, testID: "tour-layer", style: [FIXED.raised, styles.layer, FIXED.layer], children: [drawn?.ring && (_jsx(View, { "aria-hidden": true, testID: "tour-ring", style: [styles.ring, box(drawn.ring), FIXED.ring] })), _jsx(View, { "aria-live": "polite", style: FIXED.layer, children: drawn !== null && (_jsxs(View, { ref: cardRef, role: "dialog", "aria-labelledby": titleId, testID: "tour-card", style: [
                        styles.card,
                        {
                            position: 'absolute',
                            left: placement?.left ?? 0,
                            top: placement?.top ?? 0,
                            maxWidth: drawn.layer.width - 2 * TOUR_SCREEN_EDGE,
                            opacity: placement === null ? 0 : 1,
                        },
                    ], children: [_jsxs(View, { style: FIXED.heading, children: [_jsx(Text, { nativeID: titleId, role: "heading", testID: "tour-card-title", style: [styles.title, FIXED.title], children: drawn.card.title }), _jsx(CloseButton, { ref: closeRef, name: words.close, styles: styles, onPress: close })] }), _jsx(Text, { style: styles.body, children: drawn.card.body })] })) })] }));
};
// THE TOUR, FOR REACT NATIVE AND REACT-NATIVE-WEB: rendered once round the
// page, it gives the page its registry, registers the welcome on its own
// wrapper, which holds the page and so comes first in page order, and
// draws the card showing as the wrapper's first child, raised over the
// page. Drawn first, on the web the card's close button comes first in
// the order the keyboard takes; on iOS, React Native mounts a positioned
// view in the order of its z-index, so the layer is mounted last there.
export const Tour = ({ welcome, onFailure, children, ...rest }) => {
    const { registry, welcomeRef, failed, fail } = useTourHost(welcome, onFailure);
    return (_jsx(TourRegistryProvider, { value: registry, children: _jsxs(View, { ref: welcomeRef, style: FIXED.fill, children: [!failed && (_jsx(TourBoundary, { onError: fail, children: _jsx(Layer, { ...rest, registry: registry, fail: fail }) })), children] }) }));
};

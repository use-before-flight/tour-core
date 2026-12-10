import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useId, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, View, } from 'react-native';
import { clipsInBrowser } from '../tour/clipsInBrowser.js';
import { revealInBrowser } from '../tour/revealInBrowser.js';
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
    // Over the whole of `Tour`, taking no press itself.
    layer: { ...StyleSheet.absoluteFill, pointerEvents: 'box-none' },
    ring: { pointerEvents: 'none' },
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
// iOS reads this; react-native-web's does nothing, and the card's live
// region is announced instead.
const announce = (card) => {
    AccessibilityInfo.announceForAccessibility(`${card.title}. ${card.body}`);
};
const TourButton = ({ label, look, onPress, testID }) => {
    const [hovered, setHovered] = useState(false);
    return (_jsx(Pressable, { role: "button", testID: testID, onPress: onPress, onHoverIn: () => setHovered(true), onHoverOut: () => setHovered(false), style: ({ pressed }) => [
            look.rest,
            hovered && look.hovered,
            pressed && look.pressed,
        ], children: ({ pressed }) => (_jsx(Text, { style: [
                look.label,
                hovered && look.labelHovered,
                pressed && look.labelPressed,
            ], children: label })) }));
};
// THE CARD AND ITS RING, over the page and under anything drawn in a
// window of its own, such as a Modal. The card takes presses; every other
// press passes by to the page. It is announced politely as it arrives, and
// focus never moves.
const Layer = ({ styles, labels, registry, fail, ...rest }) => {
    const layerRef = useRef(null);
    const cardRef = useRef(null);
    const platform = useMemo(() => ({
        measureLayer: () => layerRef.current?.getBoundingClientRect() ?? null,
        clipsOf,
        reveal,
        announce,
    }), []);
    const { display, next, skip } = useTourLayer({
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
    const percent = drawn === null ? 0 : Math.round(drawn.progress * 100);
    return (_jsxs(View, { ref: layerRef, testID: "tour-layer", style: [styles.layer, FIXED.layer], children: [drawn?.ring && (_jsx(View, { "aria-hidden": true, testID: "tour-ring", style: [styles.ring, box(drawn.ring), FIXED.ring] })), _jsx(View, { "aria-live": "polite", style: FIXED.layer, children: drawn !== null && (_jsxs(View, { ref: cardRef, role: "dialog", "aria-labelledby": titleId, testID: "tour-card", style: [
                        styles.card,
                        {
                            position: 'absolute',
                            left: placement?.left ?? 0,
                            top: placement?.top ?? 0,
                            maxWidth: drawn.layer.width - 2 * TOUR_SCREEN_EDGE,
                            opacity: placement === null ? 0 : 1,
                        },
                    ], children: [_jsx(View, { role: "progressbar", "aria-label": words.progress, "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": percent, style: styles.progress, children: _jsx(View, { style: [styles.progressBar, { width: `${percent}%` }] }) }), _jsx(Text, { nativeID: titleId, role: "heading", testID: "tour-card-title", style: styles.title, children: drawn.card.title }), _jsx(Text, { style: styles.body, children: drawn.card.body }), _jsxs(View, { style: styles.buttons, children: [_jsx(TourButton, { label: words.skip, testID: "tour-skip", onPress: skip, look: {
                                        rest: styles.skip,
                                        hovered: styles.skipHovered,
                                        pressed: styles.skipPressed,
                                        label: styles.skipLabel,
                                        labelHovered: styles.skipLabelHovered,
                                        labelPressed: styles.skipLabelPressed,
                                    } }), _jsx(TourButton, { label: words.gotIt, testID: "tour-got-it", onPress: next, look: {
                                        rest: styles.gotIt,
                                        hovered: styles.gotItHovered,
                                        pressed: styles.gotItPressed,
                                        label: styles.gotItLabel,
                                        labelHovered: styles.gotItLabelHovered,
                                        labelPressed: styles.gotItLabelPressed,
                                    } })] })] })) })] }));
};
// THE TOUR, FOR REACT NATIVE AND REACT-NATIVE-WEB: rendered once round the
// page, it gives the page its registry, registers the welcome on its own
// wrapper, which holds the page and so comes first in page order, and
// draws the card showing as the wrapper's last child, over the page.
export const Tour = ({ welcome, onFailure, children, ...rest }) => {
    const { registry, welcomeRef, failed, fail } = useTourHost(welcome, onFailure);
    return (_jsx(TourRegistryProvider, { value: registry, children: _jsxs(View, { ref: welcomeRef, style: FIXED.fill, children: [children, !failed && (_jsx(TourBoundary, { onError: fail, children: _jsx(Layer, { ...rest, registry: registry, fail: fail }) }))] }) }));
};

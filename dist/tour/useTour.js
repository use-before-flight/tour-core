import { Component, useCallback, useLayoutEffect, useRef, useState, } from 'react';
import { createTourRegistry } from '../tourRegistry.js';
import { useRegistryItem } from '../useTourItem.js';
import { TOUR_LABELS } from './tourProps.js';
import { useTourConductor } from './useTourConductor.js';
import { useTourFrame } from './useTourFrame.js';
// WHAT `Tour` HOLDS FOR ITS LIFE: the page's registry, the welcome's ref
// for its wrapper, and whether the tour has failed. Once it has, the
// renderer draws the application alone: the layer goes, and with it the
// conductor and the frame loop.
export const useTourHost = (welcome, onFailure) => {
    const [registry] = useState(createTourRegistry);
    const welcomeRef = useRegistryItem(registry, welcome ?? null, 'nothing');
    const [failed, setFailed] = useState(false);
    const reported = useRef(false);
    const report = useRef(onFailure);
    useLayoutEffect(() => {
        report.current = onFailure;
    });
    // What the application's own report throws is dropped: there is nowhere
    // left to report it, and thrown on it would take the page down for the
    // tour's sake.
    const fail = useCallback((error) => {
        if (reported.current)
            return;
        reported.current = true;
        setFailed(true);
        try {
            report.current?.(error);
        }
        catch {
            // Dropped, as above.
        }
    }, []);
    return { registry, welcomeRef, failed, fail };
};
// WHAT THE LAYER DRAWS, and the ways on from it.
export const useTourLayer = ({ registry, seen, onSeen, onShowing, firstCardDelay, keepClear, fail, platform, }) => {
    const { showing, look, close } = useTourConductor({
        registry,
        seen,
        onSeen,
        onShowing,
        firstCardDelay,
        fail,
    });
    const display = useTourFrame({
        registry,
        showing,
        look,
        keepClear,
        fail,
        platform,
    });
    return { display, close };
};
// A label given as undefined keeps its default, so the close button is
// never left without a name.
export const tourLabels = (labels) => ({
    close: labels?.close ?? TOUR_LABELS.close,
});
// ROUND THE LAYER, so a throw while drawing a card fails the tour and
// leaves the application drawn.
export class TourBoundary extends Component {
    constructor() {
        super(...arguments);
        this.state = { failed: false };
    }
    static getDerivedStateFromError() {
        return { failed: true };
    }
    componentDidCatch(error) {
        this.props.onError(error);
    }
    render() {
        return this.state.failed ? null : this.props.children;
    }
}

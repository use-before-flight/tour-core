import { Component } from 'react';
import type { ReactNode } from 'react';
import type { TourRegistry } from '../tourRegistry.js';
import type { TourBaseProps, TourLabels, TourPlatform } from './tourProps.js';
export declare const useTourHost: (welcome: TourBaseProps["welcome"], onFailure: TourBaseProps["onFailure"]) => {
    registry: {
        register(item: import("../tourRegistry.js").TourItem): () => void;
        items(): readonly import("../tourRegistry.js").TourItem[];
        version(): number;
        subscribe(listener: () => void): () => void;
    };
    welcomeRef: import("../tourRef.js").TourRef;
    failed: boolean;
    fail: (error: unknown) => void;
};
export type TourLayerOptions = Omit<TourBaseProps, 'welcome' | 'onFailure' | 'children' | 'labels'> & {
    readonly registry: TourRegistry;
    readonly fail: (error: unknown) => void;
    readonly platform: TourPlatform;
};
export declare const useTourLayer: ({ registry, seen, onSeen, onShowing, keepClear, fail, platform, }: TourLayerOptions) => {
    display: import("./tourProps.js").TourDisplay | null;
    next: () => void;
    skip: () => void;
};
export declare const tourLabels: (labels: TourBaseProps["labels"]) => TourLabels;
interface BoundaryProps {
    onError: (error: unknown) => void;
    children: ReactNode;
}
export declare class TourBoundary extends Component<BoundaryProps, {
    failed: boolean;
}> {
    state: {
        failed: boolean;
    };
    static getDerivedStateFromError(): {
        failed: boolean;
    };
    componentDidCatch(error: unknown): void;
    render(): ReactNode;
}
export {};

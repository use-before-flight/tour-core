import type { TourElement, TourRect, TourRegistry } from './tourRegistry';
import type { TourCardSpec } from './tourSpec';
export declare const TourRegistryProvider: import("react").Provider<{
    register(item: import("./tourRegistry").TourItem): () => void;
    items(): readonly import("./tourRegistry").TourItem[];
    version(): number;
    subscribe(listener: () => void): () => void;
} | null>;
export declare const useTourRegistry: () => TourRegistry | null;
export declare const useTourItem: (card: TourCardSpec | null, ring?: "nothing" | (() => TourRect | null) | undefined) => ((element: TourElement | null) => (() => void) | undefined);

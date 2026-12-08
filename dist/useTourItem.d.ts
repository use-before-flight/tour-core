import type { TourRef } from './tourRef.js';
import type { TourElement, TourRect, TourRegistry } from './tourRegistry.js';
import type { TourCardSpec } from './tourSpec.js';
export declare const TourRegistryProvider: import("react").Provider<{
    register(item: import("./tourRegistry.js").TourItem): () => void;
    items(): readonly import("./tourRegistry.js").TourItem[];
    registerClipBox(element: TourElement): () => void;
    clipBoxes(): readonly TourElement[];
    registerLayer(element: TourElement, covers: boolean): () => void;
    layers(): readonly import("./tourRegistry.js").TourLayerElement[];
    version(): number;
    subscribe(listener: () => void): () => void;
} | null>;
export declare const useTourRegistry: () => TourRegistry | null;
export declare const useTourItem: (card: TourCardSpec | null, ring?: "nothing" | (() => TourRect | null) | undefined) => TourRef;

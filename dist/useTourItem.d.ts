import type { TourRef } from './tourRef.js';
import type { TourRect, TourRegistry } from './tourRegistry.js';
import type { TourCardSpec } from './tourSpec.js';
export declare const TourRegistryProvider: import("react").Provider<{
    register(item: import("./tourRegistry.js").TourItem): () => void;
    items(): readonly import("./tourRegistry.js").TourItem[];
    version(): number;
    subscribe(listener: () => void): () => void;
} | null>;
export declare const useTourRegistry: () => TourRegistry | null;
export type TourItemRing = 'nothing' | (() => TourRect | null) | undefined;
export declare const useRegistryItem: (registry: TourRegistry | null, card: TourCardSpec | null, ring: TourItemRing) => TourRef;
export declare const useTourItem: (card: TourCardSpec | null, ring?: TourItemRing) => TourRef;

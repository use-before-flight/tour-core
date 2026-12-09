import type { TourCardSpec } from './tourSpec.js';
export type TourRect = {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
};
export interface TourElement {
    getBoundingClientRect(): TourRect;
    compareDocumentPosition(other: object): number;
    readonly isConnected: boolean;
}
export type TourRing = 'element' | 'nothing' | (() => TourRect | null);
export type TourItem = {
    readonly card: TourCardSpec;
    readonly element: TourElement;
    readonly ring: TourRing;
};
export declare const afterDrawing: (callback: () => void) => void;
export declare const createTourRegistry: () => {
    register(item: TourItem): () => void;
    items(): readonly TourItem[];
    registerClipBox(element: TourElement): () => void;
    clipBoxes(): readonly TourElement[];
    registerLayer(element: TourElement): () => void;
    layers(): readonly TourElement[];
    version(): number;
    subscribe(listener: () => void): () => void;
};
export type TourRegistry = ReturnType<typeof createTourRegistry>;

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
}
export type TourRing = 'element' | 'nothing' | (() => TourRect | null);
export type TourItem = {
    readonly card: TourCardSpec;
    readonly element: TourElement;
    readonly ring: TourRing;
};
export type TourLayerElement = {
    readonly element: TourElement;
    readonly covers: boolean;
};
export declare const createTourRegistry: () => {
    register(item: TourItem): () => void;
    items(): readonly TourItem[];
    registerClipBox(element: TourElement): () => void;
    clipBoxes(): readonly TourElement[];
    registerLayer(element: TourElement, covers: boolean): () => void;
    layers(): readonly TourLayerElement[];
    version(): number;
    subscribe(listener: () => void): () => void;
};
export type TourRegistry = ReturnType<typeof createTourRegistry>;

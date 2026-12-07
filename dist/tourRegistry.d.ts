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
export type TourClip = {
    readonly rect: () => TourRect | null;
    readonly outer: TourClip | null;
};
export type TourItem = {
    readonly card: TourCardSpec;
    readonly element: TourElement;
    readonly ring: TourRing;
    readonly clip: TourClip | null;
};
export declare const createTourRegistry: () => {
    register(item: TourItem): () => void;
    items(): readonly TourItem[];
    version(): number;
    subscribe(listener: () => void): () => void;
};
export type TourRegistry = ReturnType<typeof createTourRegistry>;

import type { TourRect } from './tourRegistry.js';
export type TourSize = {
    readonly width: number;
    readonly height: number;
};
export type TourPlacement = {
    readonly left: number;
    readonly top: number;
};
export declare const TOUR_CARD_GAP = 12;
export declare const TOUR_RING_GROWTH = 4;
export declare const TOUR_SCREEN_EDGE = 8;
export declare const unionOf: (a: TourRect, b: TourRect) => TourRect;
export declare const placeTourCard: ({ ring, around, card, screen, keepClear, }: {
    ring: TourRect | null;
    around?: TourRect | null;
    card: TourSize;
    screen: TourSize;
    keepClear?: TourRect | null;
}) => TourPlacement;

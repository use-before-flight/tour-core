import type { TourItem, TourRect } from './tourRegistry.js';
export type TourSight = (item: TourItem, rect: TourRect) => TourRect | null;
export declare const TOUR_IN_SIGHT = 44;
export declare const isInSight: (rect: TourRect, part: TourRect | null) => boolean;
export declare const overlap: (a: TourRect, b: TourRect) => TourRect | null;
export type TourScreen = {
    readonly width: number;
    readonly height: number;
};
export declare const windowSight: (screen: TourScreen) => TourSight;

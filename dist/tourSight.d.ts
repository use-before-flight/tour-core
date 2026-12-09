import type { TourSize } from './tourPlacement.js';
import type { TourItem, TourRect } from './tourRegistry.js';
export type TourSight = (item: TourItem, rect: TourRect) => TourRect | null;
export declare const TOUR_IN_SIGHT = 44;
export declare const hasSize: (rect: TourRect) => boolean;
export declare const isInSight: (rect: TourRect, part: TourRect | null) => boolean;
export declare const overlap: (a: TourRect, b: TourRect) => TourRect | null;
export declare const enclosesSpan: (start: number, length: number, partStart: number, partLength: number) => boolean;
export declare const windowSight: (screen: TourSize) => TourSight;

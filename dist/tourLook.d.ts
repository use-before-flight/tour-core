import type { DueCard } from './tourDue.js';
export declare const TOUR_LOOK_MS = 100;
export declare const TOUR_STILL_MS = 200;
export declare const TOUR_RESTLESS_MS = 5000;
export declare const createTourStillness: () => (due: readonly DueCard[], now: number) => boolean;
export type TourStillness = ReturnType<typeof createTourStillness>;

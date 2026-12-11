import type { TourSeen } from './tourRecord.js';
export type TourCardSpec = {
    readonly id: string;
    readonly revision: number;
    readonly title: string;
    readonly body: string;
    readonly when?: (seen: TourSeen) => boolean;
};
export declare const isTourCard: (value: unknown) => value is TourCardSpec;
export declare const TOUR_CARD_ID_PATTERN: RegExp;
export declare const tourCardFaults: (cards: readonly TourCardSpec[]) => string[];

import type { TourSeen } from './tourRecord';
export type TourCardSpec = {
    readonly id: string;
    readonly revision: number;
    readonly title: string;
    readonly body: string;
    readonly when?: (seen: TourSeen) => boolean;
};
export declare const TOUR_CARD_ID_PATTERN: RegExp;
export declare const tourCardFaults: (cards: readonly TourCardSpec[]) => string[];

import type { TourCardSpec } from './tourSpec.js';
export type TourEvent = 'look' | 'next' | 'skip';
export type TourShowing = {
    readonly card: TourCardSpec;
    readonly passed: number;
    readonly count: number;
};
export type TourBetween = {
    readonly passed: number;
};
export type TourDecision = {
    readonly kind: 'stay';
} | {
    readonly kind: 'show';
    readonly showing: TourShowing;
    readonly marks: readonly TourCardSpec[];
} | {
    readonly kind: 'withdraw';
    readonly between: TourBetween;
    readonly marks: readonly TourCardSpec[];
} | {
    readonly kind: 'end';
    readonly marks: readonly TourCardSpec[];
};
export declare const decideTour: (tour: TourShowing | TourBetween | null, due: readonly TourCardSpec[], event: TourEvent) => TourDecision;
export declare const tourProgress: (showing: TourShowing) => number;
export declare const isLastCard: (showing: TourShowing) => boolean;

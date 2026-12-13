import type { TourCardSpec } from './tourSpec.js';
export type TourEvent = 'look' | 'close';
export type TourShowing = {
    readonly card: TourCardSpec;
};
export type TourDecision = {
    readonly kind: 'stay';
} | {
    readonly kind: 'show';
    readonly showing: TourShowing;
    readonly marks: readonly TourCardSpec[];
} | {
    readonly kind: 'end';
    readonly marks: readonly TourCardSpec[];
};
export declare const decideTour: (showing: TourShowing | null, due: readonly TourCardSpec[], event: TourEvent) => TourDecision;

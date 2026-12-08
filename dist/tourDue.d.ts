import type { TourSeen } from './tourRecord.js';
import type { TourElement, TourItem, TourRect } from './tourRegistry.js';
import type { TourSight } from './tourSight.js';
import type { TourCardSpec } from './tourSpec.js';
export declare const ringRect: (item: TourItem) => TourRect | null;
export declare const pageOrder: (a: TourElement, b: TourElement) => number;
export type DueCard = {
    readonly card: TourCardSpec;
    readonly rect: TourRect | null;
};
export declare const dueCards: (items: readonly TourItem[], seen: TourSeen, sight: TourSight) => DueCard[];
export declare const showingRect: (items: readonly TourItem[], id: string, sight: TourSight) => TourRect | null | undefined;
export declare const anyUnseen: (items: readonly TourItem[], seen: TourSeen) => boolean;

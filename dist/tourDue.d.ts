import type { TourSeen } from './tourRecord.js';
import type { TourItem, TourRect } from './tourRegistry.js';
import type { TourCardSpec } from './tourSpec.js';
export declare const ringRect: (item: TourItem) => TourRect | null;
export type TourDrawnItem = {
    readonly item: TourItem;
    readonly rect: TourRect | null;
};
export type DueCard = {
    readonly card: TourCardSpec;
    readonly rect: TourRect | null;
};
export declare const dueCards: (items: readonly TourItem[], seen: TourSeen) => DueCard[];
export declare const showingItem: (items: readonly TourItem[], id: string) => TourDrawnItem | undefined;

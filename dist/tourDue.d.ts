import type { TourSeen } from './tourRecord';
import type { TourItem, TourRect } from './tourRegistry';
import type { TourCardSpec } from './tourSpec';
export declare const ringRect: (item: TourItem) => TourRect | null;
export type DueCard = {
    readonly card: TourCardSpec;
    readonly rect: TourRect | null;
};
export declare const dueCards: (items: readonly TourItem[], seen: TourSeen) => DueCard[];
export declare const showingRect: (items: readonly TourItem[], id: string) => TourRect | null | undefined;

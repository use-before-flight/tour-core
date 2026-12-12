import type { ReactNode } from 'react';
import type { TourShowing } from '../tourDecide.js';
import type { TourSize } from '../tourPlacement.js';
import type { TourSeen } from '../tourRecord.js';
import type { TourElement, TourRect } from '../tourRegistry.js';
import type { TourCardSpec } from '../tourSpec.js';
export type TourLabels = {
    readonly close: string;
};
export declare const TOUR_LABELS: TourLabels;
export declare const TOUR_CLOSE_MARK = "\u00D7";
export declare const TOUR_FIRST_CARD_DELAY = 500;
export interface TourBaseProps {
    welcome?: TourCardSpec;
    seen: TourSeen;
    onSeen: (entries: TourSeen) => void;
    labels?: Partial<TourLabels>;
    onShowing?: (showing: TourShowing | null) => void;
    onFailure?: (error: unknown) => void;
    firstCardDelay?: number;
    keepClear?: (ring: TourRect, element: TourElement) => TourRect | null;
    children?: ReactNode;
}
export type TourBox = Pick<TourElement, 'getBoundingClientRect'>;
export type TourPlatform = {
    readonly measureLayer: () => TourRect | null;
    readonly clipsOf: (element: TourElement) => readonly TourBox[];
    readonly openedBy: (element: TourElement) => readonly TourBox[];
    readonly reveal: (element: TourElement) => void;
    readonly announce: (card: TourCardSpec) => void;
};
export type TourDisplay = {
    readonly card: TourCardSpec;
    readonly rect: TourRect | null;
    readonly ring: TourRect | null;
    readonly around: TourRect | null;
    readonly layer: TourSize;
    readonly keepClear: TourRect | null;
    readonly onScreen: boolean;
};

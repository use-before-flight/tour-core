import type { RefObject } from 'react';
export type TourFocusOptions = {
    readonly layerRef: RefObject<unknown>;
    readonly closeRef: RefObject<unknown>;
    readonly showing: string | null;
    readonly drawn: string | null;
    readonly placed: boolean;
    readonly enabled: boolean;
};
export declare const useTourFocus: ({ layerRef, closeRef, showing, drawn, placed, enabled, }: TourFocusOptions) => void;

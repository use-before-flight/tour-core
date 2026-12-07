import type { ReactElement, ReactNode } from 'react';
import type { TourClip, TourRect } from './tourRegistry.js';
import type { TourScreen, TourSight } from './tourSight.js';
export declare const useTourClip: () => TourClip | null;
export interface TourClipElement {
    getBoundingClientRect(): TourRect;
}
export interface TourClipBoxProps {
    children: (ref: (element: TourClipElement | null) => void) => ReactNode;
}
export declare const TourClipBox: ({ children }: TourClipBoxProps) => ReactElement;
export interface TourUnclippedProps {
    children: ReactNode;
}
export declare const TourUnclipped: ({ children }: TourUnclippedProps) => ReactElement;
export declare const clipSight: (screen: TourScreen) => TourSight;

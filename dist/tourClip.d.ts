import type { ReactNode } from 'react';
import type { TourElement } from './tourRegistry.js';
import type { TourScreen, TourSight } from './tourSight.js';
export interface TourClipBoxProps {
    children: (ref: (element: TourElement | null) => void) => ReactNode;
}
export declare const TourClipBox: ({ children }: TourClipBoxProps) => ReactNode;
export declare const clipSight: (screen: TourScreen, boxes: readonly TourElement[]) => TourSight;

import type { ReactNode } from 'react';
import type { TourSize } from './tourPlacement.js';
import type { TourRef } from './tourRef.js';
import type { TourElement } from './tourRegistry.js';
import type { TourSight } from './tourSight.js';
export interface TourClipBoxProps {
    children: (ref: TourRef) => ReactNode;
}
export declare const TourClipBox: ({ children }: TourClipBoxProps) => ReactNode;
export declare const clipSight: (screen: TourSize, boxes: readonly TourElement[]) => TourSight;

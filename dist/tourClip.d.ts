import type { ReactNode } from 'react';
import type { TourSize } from './tourPlacement.js';
import type { TourRef } from './tourRef.js';
import type { TourRegistry } from './tourRegistry.js';
import type { TourSight } from './tourSight.js';
export interface TourClipBoxProps {
    children: (ref: TourRef) => ReactNode;
}
export declare const TourClipBox: ({ children }: TourClipBoxProps) => ReactNode;
export interface TourLayerProps {
    covers: boolean;
    children: (ref: TourRef) => ReactNode;
}
export declare const TourLayer: ({ covers, children }: TourLayerProps) => ReactNode;
export declare const clipSight: (screen: TourSize, registry: Pick<TourRegistry, "clipBoxes" | "layers">) => TourSight;

import type { TourElement } from '../tourRegistry.js';
import type { TourBox } from './tourProps.js';
export declare const isElement: (node: unknown) => node is Element;
export declare const clipsInBrowser: (element: TourElement) => readonly TourBox[];

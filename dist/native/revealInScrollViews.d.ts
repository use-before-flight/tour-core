import type { ScrollViewImperativeMethods } from 'react-native';
import type { TourElement } from '../tourRegistry.js';
import type { TourBox } from '../tour/tourProps.js';
declare const MEASURES: readonly ["scrollTop", "scrollLeft", "scrollHeight", "scrollWidth", "clientHeight", "clientWidth"];
type ScrollViewElement = Pick<ScrollViewImperativeMethods, 'scrollTo'> & {
    readonly [Measure in (typeof MEASURES)[number]]: number;
} & TourBox;
export declare const scrollViewsHolding: (element: TourElement) => readonly ScrollViewElement[];
export declare const revealInScrollViews: (element: TourElement) => void;
export {};

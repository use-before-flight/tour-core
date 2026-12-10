import type { ScrollViewImperativeMethods } from 'react-native';
import type { TourElement, TourRect } from '../tourRegistry.js';
declare const MEASURES: readonly ["scrollTop", "scrollLeft", "scrollHeight", "scrollWidth", "clientHeight", "clientWidth"];
type ScrollViewElement = Pick<ScrollViewImperativeMethods, 'scrollTo'> & {
    readonly [Measure in (typeof MEASURES)[number]]: number;
} & {
    getBoundingClientRect(): TourRect;
};
export declare const scrollViewsHolding: (element: TourElement) => readonly ScrollViewElement[];
export declare const revealInScrollViews: (element: TourElement) => void;
export {};

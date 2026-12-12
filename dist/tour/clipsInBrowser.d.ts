import type { TourElement } from '../tourRegistry.js';
import type { TourBox } from './tourProps.js';
export declare const isElement: (node: unknown) => node is Element;
export type BrowserHolder = {
    readonly node: Element;
    readonly style: CSSStyleDeclaration;
};
export declare const holdersInBrowser: (element: Element, view: Window) => {
    readonly boxes: readonly BrowserHolder[];
    readonly fixed: boolean;
};
export declare const clipsInBrowser: (element: TourElement) => readonly TourBox[];

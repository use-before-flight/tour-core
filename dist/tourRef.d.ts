import type { TourElement } from './tourRegistry.js';
export type TourRef = (element: TourElement | null) => (() => void) | undefined;
export declare const useRegisteringRef: (register: ((element: TourElement) => () => void) | null) => TourRef;

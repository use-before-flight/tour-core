import type { TourElement } from './tourRegistry.js';
export type TourRef = (element: TourElement | null) => (() => void) | undefined;
type Register = (element: TourElement) => () => void;
export declare const useRegisteringRef: (register: Register | null) => TourRef;
export {};

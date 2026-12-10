import type { TourBaseProps } from '../tour/tourProps.js';
export * from '../index.js';
export type { TourBaseProps, TourLabels } from '../tour/tourProps.js';
export type TourSlot = 'layer' | 'ring' | 'card' | 'title' | 'body' | 'progress' | 'progressBar' | 'buttons' | 'gotIt' | 'skip';
export type TourStyles = {
    readonly [Slot in TourSlot]?: string;
};
export interface TourProps extends TourBaseProps {
    styles: TourStyles;
    container?: Element | null;
}
export declare const Tour: ({ welcome, onFailure, container, children, ...rest }: TourProps) => import("react").JSX.Element;

import type { StyleProp, TextStyle, ViewStyle } from 'react-native';
import type { TourBaseProps } from '../tour/tourProps.js';
export * from '../index.js';
export type { TourBaseProps, TourLabels } from '../tour/tourProps.js';
export type TourViewSlot = 'layer' | 'ring' | 'card' | 'progress' | 'progressBar' | 'buttons' | 'gotIt' | 'gotItHovered' | 'gotItPressed' | 'skip' | 'skipHovered' | 'skipPressed';
export type TourTextSlot = 'title' | 'body' | 'gotItLabel' | 'gotItLabelHovered' | 'gotItLabelPressed' | 'skipLabel' | 'skipLabelHovered' | 'skipLabelPressed';
export type TourStyles = {
    readonly [Slot in TourViewSlot]?: StyleProp<ViewStyle>;
} & {
    readonly [Slot in TourTextSlot]?: StyleProp<TextStyle>;
};
export interface TourProps extends TourBaseProps {
    styles: TourStyles;
}
export declare const Tour: ({ welcome, onFailure, children, ...rest }: TourProps) => import("react").JSX.Element;

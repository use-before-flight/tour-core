import type { StyleProp, TextStyle, ViewStyle } from 'react-native';
import type { TourBaseProps } from '../tour/tourProps.js';
export * from '../index.js';
export { TOUR_FIRST_CARD_DELAY } from '../tour/tourProps.js';
export type { TourBaseProps, TourLabels } from '../tour/tourProps.js';
export type TourViewSlot = 'layer' | 'ring' | 'card' | 'close' | 'closeHovered' | 'closePressed';
export type TourTextSlot = 'title' | 'body' | 'closeMark' | 'closeMarkHovered' | 'closeMarkPressed';
export type TourStyles = {
    readonly [Slot in TourViewSlot]?: StyleProp<ViewStyle>;
} & {
    readonly [Slot in TourTextSlot]?: StyleProp<TextStyle>;
};
export interface TourProps extends TourBaseProps {
    styles: TourStyles;
}
export declare const Tour: ({ welcome, onFailure, children, ...rest }: TourProps) => import("react").JSX.Element;

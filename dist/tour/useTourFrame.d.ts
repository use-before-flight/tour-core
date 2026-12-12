import type { TourShowing } from '../tourDecide.js';
import type { TourPlacement, TourSize } from '../tourPlacement.js';
import type { TourRegistry } from '../tourRegistry.js';
import type { TourBaseProps, TourDisplay, TourPlatform } from './tourProps.js';
export type TourFrameOptions = {
    readonly registry: TourRegistry;
    readonly showing: TourShowing | null;
    readonly look: () => void;
    readonly keepClear: TourBaseProps['keepClear'];
    readonly fail: (error: unknown) => void;
    readonly platform: TourPlatform;
};
export declare const useTourFrame: (options: TourFrameOptions) => TourDisplay | null;
export declare const useTourPlacement: (display: TourDisplay | null, measureCard: () => TourSize | null) => TourPlacement | null;

import type { TourShowing } from '../tourDecide.js';
import type { TourRegistry } from '../tourRegistry.js';
import type { TourBaseProps } from './tourProps.js';
export type TourConductorOptions = Pick<TourBaseProps, 'seen' | 'onSeen' | 'onShowing' | 'firstCardDelay'> & {
    readonly registry: TourRegistry;
    readonly fail: (error: unknown) => void;
};
export declare const useTourConductor: (options: TourConductorOptions) => {
    showing: TourShowing | null;
    look: () => void;
    close: () => void;
};

import type { TourShowing } from '../tourDecide.js';
import type { TourSeen } from '../tourRecord.js';
import type { TourRegistry } from '../tourRegistry.js';
export type TourConductorOptions = {
    readonly registry: TourRegistry;
    readonly seen: TourSeen;
    readonly onSeen: (entries: TourSeen) => void;
    readonly onShowing?: (showing: TourShowing | null) => void;
    readonly fail: (error: unknown) => void;
};
export declare const useTourConductor: (options: TourConductorOptions) => {
    showing: TourShowing | null;
    look: () => void;
    next: () => void;
    skip: () => void;
};

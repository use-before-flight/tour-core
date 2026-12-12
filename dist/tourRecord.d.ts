import type { TourCardSpec } from './tourSpec.js';
export type TourSeen = Readonly<Record<string, number>>;
export declare const readTourSeen: (raw: unknown) => Record<string, number>;
export declare const isUnseen: (card: Pick<TourCardSpec, "id" | "revision">, seen: TourSeen) => boolean;
export declare const cardsSeen: (cards: readonly TourCardSpec[]) => Record<string, number>;
export declare const isNewcomer: (seen: TourSeen) => boolean;

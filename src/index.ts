// A TOUR OF AN APPLICATION'S OWN CONTROLS: each control declares the card
// that explains it, and the tour is whichever cards the user has not seen
// whose controls are in sight, in the order the page draws them.
// React is the one thing it imports.
export { TOUR_CARD_ID_PATTERN, tourCardFaults } from './tourSpec.js'
export type { TourCardSpec } from './tourSpec.js'
export { cardsSeen, isNewcomer, isUnseen, readTourSeen } from './tourRecord.js'
export type { TourSeen } from './tourRecord.js'
export { createTourRegistry } from './tourRegistry.js'
export type {
  TourElement,
  TourItem,
  TourRect,
  TourLayerElement,
  TourRegistry,
  TourRing,
} from './tourRegistry.js'
export { isInSight, TOUR_IN_SIGHT, windowSight } from './tourSight.js'
export type { TourSight } from './tourSight.js'
export { clipSight, TourClipBox, TourLayer } from './tourClip.js'
export type { TourClipBoxProps, TourLayerProps } from './tourClip.js'
export { anyUnseen, dueCards, ringRect, showingRect } from './tourDue.js'
export type { DueCard } from './tourDue.js'
export {
  createTourStillness,
  TOUR_LOOK_MS,
  TOUR_RESTLESS_MS,
  TOUR_STILL_MS,
} from './tourLook.js'
export type { TourStillness } from './tourLook.js'
export { decideTour, isLastCard, tourProgress } from './tourDecide.js'
export type {
  TourBetween,
  TourDecision,
  TourEvent,
  TourShowing,
} from './tourDecide.js'
export {
  placeTourCard,
  TOUR_CARD_GAP,
  TOUR_SCREEN_EDGE,
} from './tourPlacement.js'
export type { TourPlacement, TourSize } from './tourPlacement.js'
export { mergeTourRefs } from './tourRef.js'
export type { TourRef } from './tourRef.js'
export {
  TourRegistryProvider,
  useTourItem,
  useTourRegistry,
} from './useTourItem.js'

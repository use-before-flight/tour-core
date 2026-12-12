// A TOUR OF AN APPLICATION'S OWN CONTROLS: each control declares the card
// that explains it, and the tour is whichever cards the user has not seen
// whose controls are drawn, in the order the page draws them. This core
// imports React alone; `tour-core/native` and `tour-core/dom` each add the
// `Tour` that draws the cards on their platform, and export all of this.
export { isTourCard, TOUR_CARD_ID_PATTERN, tourCardFaults } from './tourSpec.js'
export type { TourCardSpec } from './tourSpec.js'
export { cardsSeen, isNewcomer, isUnseen, readTourSeen } from './tourRecord.js'
export type { TourSeen } from './tourRecord.js'
export { createTourRegistry } from './tourRegistry.js'
export type {
  TourElement,
  TourItem,
  TourRect,
  TourRegistry,
  TourRing,
} from './tourRegistry.js'
export { dueCards, ringRect, showingItem } from './tourDue.js'
export type { DueCard, TourDrawnItem } from './tourDue.js'
export { decideTour } from './tourDecide.js'
export type { TourDecision, TourEvent, TourShowing } from './tourDecide.js'
export {
  placeTourCard,
  TOUR_CARD_GAP,
  TOUR_RING_GROWTH,
  TOUR_SCREEN_EDGE,
} from './tourPlacement.js'
export type { TourPlacement, TourSize } from './tourPlacement.js'
export type { TourRef } from './tourRef.js'
export { TOUR_FIRST_CARD_DELAY } from './tour/tourProps.js'
export {
  TourRegistryProvider,
  useTourItem,
  useTourRegistry,
} from './useTourItem.js'
export type { TourItemRing } from './useTourItem.js'

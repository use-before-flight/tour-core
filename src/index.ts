// A TOUR OF AN APPLICATION'S OWN CONTROLS: each control declares the card
// that explains it, and the tour is whichever cards the user has not seen
// whose controls are on the page, in the order the page draws them.
// React is the one thing it imports.
export { TOUR_CARD_ID_PATTERN, tourCardFaults } from './tourSpec'
export type { TourCardSpec } from './tourSpec'
export { cardsSeen, isNewcomer, isUnseen, readTourSeen } from './tourRecord'
export type { TourSeen } from './tourRecord'
export { createTourRegistry } from './tourRegistry'
export type {
  TourElement,
  TourItem,
  TourRect,
  TourRegistry,
  TourRing,
} from './tourRegistry'
export { dueCards, ringRect, showingRect } from './tourDue'
export type { DueCard } from './tourDue'
export { decideTour, isLastCard, tourProgress } from './tourDecide'
export type { TourDecision, TourEvent, TourShowing } from './tourDecide'
export { placeTourCard, TOUR_CARD_GAP, TOUR_SCREEN_EDGE } from './tourPlacement'
export type { TourPlacement, TourSize } from './tourPlacement'
export {
  TourRegistryProvider,
  useTourItem,
  useTourRegistry,
} from './useTourItem'

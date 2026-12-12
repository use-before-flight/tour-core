import type { ReactNode } from 'react'
import type { TourShowing } from '../tourDecide.js'
import type { TourSize } from '../tourPlacement.js'
import type { TourSeen } from '../tourRecord.js'
import type { TourElement, TourRect } from '../tourRegistry.js'
import type { TourCardSpec } from '../tourSpec.js'

// The words a card uses that are not the card's own.
export type TourLabels = {
  // What a screen reader calls the close button, which shows only a mark.
  readonly close: string
}

export const TOUR_LABELS: TourLabels = {
  close: 'Close',
}

// The close button's mark: the multiplication sign, which is in the
// application's own text font, where a cross such as ✕ usually is not and
// is drawn from a symbol font of another look on each platform.
export const TOUR_CLOSE_MARK = '×'

// How long `Tour` waits, once drawn, before it shows any card. A screen
// reader on the web announces only what arrives in a live region already
// on the page, and a card shown at once arrives with the layer that holds
// its region, so the first card would go unannounced.
export const TOUR_FIRST_CARD_DELAY = 500

// WHAT AN APPLICATION HANDS `Tour`, whichever renderer draws it; each adds
// the styles its platform takes.
export interface TourBaseProps {
  // The card that rings nothing and comes before every other, registered
  // on `Tour`'s own wrapper. Made once, since a new one registers afresh.
  welcome?: TourCardSpec
  // The record, as the application keeps it.
  seen: TourSeen
  // The entry the close button marks, for the application to add to the
  // record and hand back as `seen`.
  onSeen: (entries: TourSeen) => void
  labels?: Partial<TourLabels>
  // Whenever the card showing changes: the card showing, or null.
  onShowing?: (showing: TourShowing | null) => void
  // Something of the tour's threw. `Tour` draws nothing more until it is
  // mounted again, and calls nothing more but `onShowing(null)`, if a card
  // was showing.
  onFailure?: (error: unknown) => void
  // In milliseconds; `TOUR_FIRST_CARD_DELAY` by default. A test may set 0.
  firstCardDelay?: number
  // A rectangle the card must not cover, given the whole of what it rings,
  // both in the window's coordinates, and the element registered, such as
  // an open menu whose row the card explains: the card stands beside it.
  // Asked at every frame, so the element lets an application find the menu
  // from the row rather than search the page.
  keepClear?: (ring: TourRect, element: TourElement) => TourRect | null
  children?: ReactNode
}

// A box round a control that hides whatever of it lies outside the box.
export type TourBox = Pick<TourElement, 'getBoundingClientRect'>

// WHAT A RENDERER DOES ITS OWN WAY.
export type TourPlatform = {
  // Where the layer the card is drawn in lies, in the window's
  // coordinates; null until it is drawn.
  readonly measureLayer: () => TourRect | null
  // The boxes round the element that clip it. Asked once for each element
  // a card rings, as finding them may read styles, and each is measured
  // at every frame.
  readonly clipsOf: (element: TourElement) => readonly TourBox[]
  // What the element has open, such as the list a picker opens, which the
  // card stands clear of as of the control itself. Asked at every frame,
  // as a list opens and shuts while the card shows.
  readonly openedBy: (element: TourElement) => readonly TourBox[]
  // Scrolls what holds the element so it comes into view.
  readonly reveal: (element: TourElement) => void
  readonly announce: (card: TourCardSpec) => void
}

// WHAT THE LAYER DRAWS NOW, worked out at every frame a card shows.
export type TourDisplay = {
  readonly card: TourCardSpec
  // What the card rings and the ring round it, from the layer's top left;
  // null for nothing.
  readonly rect: TourRect | null
  readonly ring: TourRect | null
  // What the card rings with whatever its control has open, which the card
  // is placed round, from the layer's top left; null for nothing.
  readonly around: TourRect | null
  readonly layer: TourSize
  readonly keepClear: TourRect | null
  // Whether the ring and card are drawn: while some of what the card
  // rings can be seen, inside the layer and every box that clips it, or
  // it rings nothing.
  readonly onScreen: boolean
}

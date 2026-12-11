import { isUnseen } from './tourRecord.js'
import type { TourSeen } from './tourRecord.js'
import type { TourElement, TourItem, TourRect } from './tourRegistry.js'
import type { TourCardSpec } from './tourSpec.js'

// WHICH CARDS ARE DUE, AND IN WHAT ORDER. Due: unseen, its condition, if
// it has one, holds, and its control is drawn, on the screen or off it.
// In page order: the order the page draws its elements, an element before
// everything inside it, so no card states a position.

// The bit `compareDocumentPosition` sets when the other element comes
// after this one, whether inside it or past its end. The same in a
// browser and in React Native.
const FOLLOWING = 4

// What a card rings, measured now: null when it rings nothing, or when
// what it measures is not there.
export const ringRect = (item: TourItem): TourRect | null => {
  if (item.ring === 'nothing') return null
  if (item.ring === 'element') return item.element.getBoundingClientRect()
  return item.ring()
}

const isWanted = (card: TourCardSpec, seen: TourSeen): boolean =>
  isUnseen(card, seen) && (card.when === undefined || card.when(seen))

// A REGISTRATION THAT IS DRAWN, with the whole rectangle it rings, or null
// when it rings nothing.
export type TourDrawnItem = {
  readonly item: TourItem
  readonly rect: TourRect | null
}

// Drawn: a card that rings nothing, for as long as it is registered; any
// other, while what it rings has some size. A control not displayed has
// none, and a measure that answers no number counts as none.
const drawn = (item: TourItem): TourDrawnItem | undefined => {
  if (item.ring === 'nothing') return { item, rect: null }
  const rect = ringRect(item)
  if (rect === null || !(rect.width > 0 || rect.height > 0)) return undefined
  return { item, rect }
}

const pageOrder = (a: TourElement, b: TourElement): number => {
  if (a === b) return 0
  return a.compareDocumentPosition(b) & FOLLOWING ? -1 : 1
}

export type DueCard = {
  readonly card: TourCardSpec
  // The whole of what it rings: null for nothing.
  readonly rect: TourRect | null
}

// THE DUE CARDS, in page order, one for each id: a control drawn twice
// declares one card, placed and ringed by whichever of its drawn
// registrations comes first in the page.
export const dueCards = (
  items: readonly TourItem[],
  seen: TourSeen
): DueCard[] => {
  const found: TourDrawnItem[] = []
  for (const item of items) {
    if (!isWanted(item.card, seen)) continue
    const one = drawn(item)
    if (one !== undefined) found.push(one)
  }
  found.sort((a, b) => pageOrder(a.item.element, b.item.element))
  const ids = new Set<string>()
  const due: DueCard[] = []
  for (const { item, rect } of found) {
    if (ids.has(item.card.id)) continue
    ids.add(item.card.id)
    due.push({ card: item.card, rect })
  }
  return due
}

// THE CARD SHOWING, by its id: its first drawn registration in page order,
// the one `dueCards` placed it by, with what it rings now; or undefined
// once none is drawn, so the card has gone with its control.
export const showingItem = (
  items: readonly TourItem[],
  id: string
): TourDrawnItem | undefined => {
  let first: TourDrawnItem | undefined
  for (const item of items) {
    if (item.card.id !== id) continue
    const one = drawn(item)
    if (one === undefined) continue
    if (first === undefined || pageOrder(item.element, first.item.element) < 0)
      first = one
  }
  return first
}

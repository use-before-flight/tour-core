import { isUnseen } from './tourRecord.js'
import type { TourSeen } from './tourRecord.js'
import type { TourElement, TourItem, TourRect } from './tourRegistry.js'
import type { TourCardSpec } from './tourSpec.js'

// WHICH CARDS ARE DUE, AND IN WHAT ORDER. Due: unseen, drawn, and its
// condition, if it has one, holds. In page order: the order the page
// draws its elements, an element before everything inside it, so no card
// states a position.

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

// DRAWN: on the page now, at some size, though not necessarily on the
// screen (a panel sliding in from beyond the edge counts). A card that
// rings nothing is drawn for as long as it is registered.
const isDrawn = (item: TourItem, rect: TourRect | null): boolean =>
  item.ring === 'nothing' ||
  (rect !== null && (rect.width > 0 || rect.height > 0))

const pageOrder = (a: TourElement, b: TourElement): number => {
  if (a === b) return 0
  return a.compareDocumentPosition(b) & FOLLOWING ? -1 : 1
}

export type DueCard = {
  readonly card: TourCardSpec
  // What it rings now: null for nothing.
  readonly rect: TourRect | null
}

// THE DUE CARDS, in page order, one for each id: a control drawn twice
// declares one card, placed and ringed by whichever of its registrations
// comes first in the page.
export const dueCards = (
  items: readonly TourItem[],
  seen: TourSeen
): DueCard[] => {
  const drawn: { item: TourItem; rect: TourRect | null }[] = []
  for (const item of items) {
    const { card } = item
    if (!isUnseen(card, seen)) continue
    if (card.when !== undefined && !card.when(seen)) continue
    const rect = ringRect(item)
    if (isDrawn(item, rect)) drawn.push({ item, rect })
  }
  drawn.sort((a, b) => pageOrder(a.item.element, b.item.element))
  const ids = new Set<string>()
  const due: DueCard[] = []
  for (const { item, rect } of drawn) {
    if (ids.has(item.card.id)) continue
    ids.add(item.card.id)
    due.push({ card: item.card, rect })
  }
  return due
}

// WHAT A SHOWING CARD RINGS NOW, by its id: null when it rings nothing,
// and undefined when none of its registrations is drawn, so the card has
// gone with its control.
export const showingRect = (
  items: readonly TourItem[],
  id: string
): TourRect | null | undefined => {
  let first: { item: TourItem; rect: TourRect | null } | undefined
  for (const item of items) {
    if (item.card.id !== id) continue
    const rect = ringRect(item)
    if (!isDrawn(item, rect)) continue
    if (first === undefined || pageOrder(item.element, first.item.element) < 0)
      first = { item, rect }
  }
  return first === undefined ? undefined : first.rect
}

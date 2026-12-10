import { TOUR_CARD_ID_PATTERN } from './tourSpec.js'
import type { TourCardSpec } from './tourSpec.js'

// THE USER'S RECORD: for each card they have seen, the revision they
// saw. One mark, whether they read the card or skipped past it, because
// nothing tells the two apart. There is no entry for a tour: a tour is
// only the cards shown one after another.
//
// Made with no prototype, so a card id that names one of Object's own
// members ("constructor") reads as unseen rather than as the member.
export type TourSeen = Readonly<Record<string, number>>

const emptySeen = (): Record<string, number> =>
  Object.create(null) as Record<string, number>

const isRevision = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0

// A RECORD FROM OUTSIDE — storage, or a host — kept entry by entry: an
// entry whose key is not a card id or whose value is not a revision is
// dropped, and the rest stand, so one bad entry shows the user one
// card again rather than every card. An entry for a card no longer
// declared is kept, and ignored.
export const readTourSeen = (raw: unknown): Record<string, number> => {
  const seen = emptySeen()
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return seen
  }
  for (const [id, revision] of Object.entries(raw)) {
    if (TOUR_CARD_ID_PATTERN.test(id) && isRevision(revision)) {
      seen[id] = revision
    }
  }
  return seen
}

// Unseen: never seen, or seen at a lower revision than the card's own.
export const isUnseen = (
  card: Pick<TourCardSpec, 'id' | 'revision'>,
  seen: TourSeen
): boolean => {
  const revision = Object.prototype.hasOwnProperty.call(seen, card.id)
    ? seen[card.id]
    : undefined
  return revision === undefined || revision < card.revision
}

// The entries that mark cards seen, at their revisions: one card for
// Got it, every due card for Skip.
export const cardsSeen = (
  cards: readonly TourCardSpec[]
): Record<string, number> => {
  const seen = emptySeen()
  for (const card of cards) seen[card.id] = card.revision
  return seen
}

// A newcomer has seen nothing.
export const isNewcomer = (seen: TourSeen): boolean =>
  Object.keys(seen).length === 0

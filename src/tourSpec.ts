import type { TourSeen } from './tourRecord.js'

// ONE CARD OF A TOUR, as the control it explains declares it. Written in
// code, so the compiler checks its shape; `tourCardFaults` checks what
// the compiler cannot, and an application runs it over every card it
// declares in a test, so a bad card fails a build rather than reaching a
// user.
//
// THE ID IS KEPT ON USERS' DEVICES, in the record of what they have
// seen, so it is never reused for different words. RAISING THE REVISION
// shows the card again to everyone who saw an earlier one; a fix to a
// word needs none.
//
// `when` is a condition on the record alone: a card for newcomers is one
// whose condition is that the record is empty. A condition on the
// application's own state is the control's to make, by registering its
// card or not, so this code names no store.
export type TourCardSpec = {
  readonly id: string
  readonly revision: number
  readonly title: string
  readonly body: string
  readonly when?: (seen: TourSeen) => boolean
}

// Whether a value has a card's shape: for a value the compiler cannot
// see, such as an export of a module loaded while a test runs.
export const isTourCard = (value: unknown): value is TourCardSpec =>
  typeof value === 'object' &&
  value !== null &&
  'id' in value &&
  typeof value.id === 'string' &&
  'revision' in value &&
  typeof value.revision === 'number' &&
  'title' in value &&
  typeof value.title === 'string' &&
  'body' in value &&
  typeof value.body === 'string' &&
  (!('when' in value) ||
    value.when === undefined ||
    typeof value.when === 'function')

// Lower-case letters, digits and hyphens, so an id can be folded into a
// longer one (a server's list of seen ids, say) without escaping.
export const TOUR_CARD_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/

// Every way a set of cards fails the rules the compiler cannot check,
// one sentence each, naming the card; none when they are sound.
export const tourCardFaults = (cards: readonly TourCardSpec[]): string[] => {
  const faults: string[] = []
  const ids = new Set<string>()
  for (const card of cards) {
    if (!TOUR_CARD_ID_PATTERN.test(card.id)) {
      faults.push(
        `Card "${card.id}" has an id that is not lower-case letters, digits and hyphens.`
      )
    }
    if (!Number.isInteger(card.revision) || card.revision < 1) {
      faults.push(
        `Card "${card.id}" has revision ${card.revision}, not a whole number from 1.`
      )
    }
    if (card.title.trim() === '') {
      faults.push(`Card "${card.id}" has no title.`)
    }
    if (card.body.trim() === '') {
      faults.push(`Card "${card.id}" has no words.`)
    }
    if (ids.has(card.id)) {
      faults.push(`Card "${card.id}" is declared more than once.`)
    }
    ids.add(card.id)
  }
  return faults
}

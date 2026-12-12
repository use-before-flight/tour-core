import { describe, expect, it } from 'bun:test'
import { decideTour } from '../src/index.js'
import type { TourCardSpec, TourDecision, TourShowing } from '../src/index.js'

const card = (id: string): TourCardSpec => ({
  id,
  revision: 1,
  title: id,
  body: `About ${id}.`,
})

const NEWCOMER = [
  'welcome',
  'canvas',
  'badge',
  'save',
  'undo',
  'zoom',
  'search',
  'help',
].map(card)

const shown = (decision: TourDecision): string => {
  if (decision.kind !== 'show') throw new Error(`Expected a card shown`)
  return decision.showing.card.id
}

const ids = (cards: readonly TourCardSpec[]): string[] => cards.map((c) => c.id)

describe('what the tour does next', () => {
  it("takes a newcomer through the first visit's cards in page order", () => {
    let decision = decideTour(null, NEWCOMER, 'look')
    let due = NEWCOMER
    const seen: string[] = []
    const marked: string[] = []
    while (decision.kind === 'show') {
      const { showing } = decision
      seen.push(showing.card.id)
      decision = decideTour(showing, due, 'close')
      if (decision.kind !== 'stay') marked.push(...ids(decision.marks))
      due = due.filter((c) => c.id !== showing.card.id)
    }
    expect(decision.kind).toBe('end')
    expect(seen).toEqual(ids(NEWCOMER))
    expect(marked).toEqual(ids(NEWCOMER))
  })

  it('works the tour out again at a close, taking in what changed', () => {
    // On Undo the window narrows: Zoom and Search move into a menu, and the
    // menu's button is drawn.
    const undo: TourShowing = { card: card('undo') }
    const after = [card('undo'), card('help'), card('menu')]
    expect(shown(decideTour(undo, after, 'close'))).toBe('help')
  })

  it('marks only the card showing at a close, and no card the user has not seen', () => {
    const search: TourShowing = { card: card('search') }
    const decision = decideTour(
      search,
      [card('search'), card('help'), card('zoom')],
      'close'
    )
    expect(decision).toEqual({
      kind: 'show',
      showing: { card: card('help') },
      marks: [card('search')],
    })
  })

  it('leaves the card showing while it is still due', () => {
    const search: TourShowing = { card: card('search') }
    expect(
      decideTour(search, [card('search'), card('x'), card('y')], 'look')
    ).toEqual({ kind: 'stay' })
  })

  it('withdraws a card no longer due, unmarked, and shows the next in the same decision', () => {
    const search: TourShowing = { card: card('search') }
    expect(decideTour(search, [card('help')], 'look')).toEqual({
      kind: 'show',
      showing: { card: card('help') },
      marks: [],
    })
  })

  it('ends the tour when nothing is due as its card is withdrawn', () => {
    const search: TourShowing = { card: card('search') }
    expect(decideTour(search, [], 'look')).toEqual({ kind: 'end', marks: [] })
  })

  it("ends the tour at the last due card's close, marking it", () => {
    const help: TourShowing = { card: card('help') }
    expect(decideTour(help, [card('help')], 'close')).toEqual({
      kind: 'end',
      marks: [card('help')],
    })
  })

  it('shows nothing while nothing is due, and does nothing with no card showing', () => {
    expect(decideTour(null, [], 'look')).toEqual({ kind: 'stay' })
    expect(decideTour(null, NEWCOMER, 'close')).toEqual({ kind: 'stay' })
  })
})

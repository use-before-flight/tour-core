import { describe, expect, it } from 'bun:test'
import { decideTour, isLastCard, tourProgress } from '../src/index.js'
import type {
  TourBetween,
  TourCardSpec,
  TourDecision,
  TourShowing,
} from '../src/index.js'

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

const shown = (decision: TourDecision): TourShowing => {
  if (decision.kind !== 'show') throw new Error(`Expected a card shown`)
  return decision.showing
}

// "n of N", as the progress bar draws it.
const reads = (showing: TourShowing): string =>
  `${showing.card.id} ${showing.passed + 1} of ${showing.count}`

describe('what the tour does next', () => {
  it("takes a newcomer through the first visit's cards in page order", () => {
    let decision = decideTour(null, NEWCOMER, 'look')
    let due = NEWCOMER
    const seen: string[] = []
    const marked: string[] = []
    while (decision.kind === 'show') {
      const { showing } = decision
      seen.push(reads(showing))
      decision = decideTour(showing, due, 'next')
      if (decision.kind !== 'stay') {
        marked.push(...decision.marks.map((c) => c.id))
      }
      due = due.filter((c) => c.id !== showing.card.id)
    }
    expect(decision.kind).toBe('end')
    expect(marked).toEqual(NEWCOMER.map((c) => c.id))
    expect(seen).toEqual([
      'welcome 1 of 8',
      'canvas 2 of 8',
      'badge 3 of 8',
      'save 4 of 8',
      'undo 5 of 8',
      'zoom 6 of 8',
      'search 7 of 8',
      'help 8 of 8',
    ])
  })

  it('works the tour out again at Next, taking in what changed', () => {
    // On Undo, 5 of 8, the window narrows: Zoom and Search move into a
    // menu, and the menu's button is drawn.
    const undo: TourShowing = { card: card('undo'), passed: 4, count: 8 }
    const after = [card('undo'), card('help'), card('menu')]
    expect(reads(shown(decideTour(undo, after, 'next')))).toBe('help 6 of 7')
  })

  it('leaves the card showing, and its progress, while it is still due', () => {
    const search: TourShowing = { card: card('search'), passed: 6, count: 8 }
    expect(
      decideTour(search, [card('search'), card('x'), card('y')], 'look')
    ).toEqual({ kind: 'stay' })
  })

  it('withdraws a card no longer due, unmarked, and shows the next only at a later look', () => {
    const search: TourShowing = { card: card('search'), passed: 6, count: 8 }
    const withdrawn = decideTour(search, [card('help')], 'look')
    expect(withdrawn).toEqual({
      kind: 'withdraw',
      between: { passed: 6 },
      marks: [],
    })
    const between: TourBetween = { passed: 6 }
    expect(decideTour(between, [card('help')], 'look')).toEqual({
      kind: 'show',
      showing: { card: card('help'), passed: 6, count: 7 },
      marks: [],
    })
  })

  it('ends the tour when nothing is due as its card is withdrawn, or between cards', () => {
    const search: TourShowing = { card: card('search'), passed: 6, count: 8 }
    expect(decideTour(search, [], 'look')).toEqual({ kind: 'end', marks: [] })
    expect(decideTour({ passed: 6 }, [], 'look')).toEqual({
      kind: 'end',
      marks: [],
    })
  })

  it('does nothing at Next or Skip between cards, with no card to press them on', () => {
    expect(decideTour({ passed: 6 }, NEWCOMER, 'next')).toEqual({
      kind: 'stay',
    })
    expect(decideTour({ passed: 6 }, NEWCOMER, 'skip')).toEqual({
      kind: 'stay',
    })
  })

  it('marks every due card at Skip, the one showing first, and ends', () => {
    const search: TourShowing = { card: card('search'), passed: 6, count: 8 }
    const decision = decideTour(search, [card('search'), card('help')], 'skip')
    expect(decision.kind).toBe('end')
    expect(
      decision.kind === 'end' ? decision.marks.map((c) => c.id) : []
    ).toEqual(['search', 'help'])
  })

  it('shows nothing while nothing is due, and does nothing with no card showing', () => {
    expect(decideTour(null, [], 'look')).toEqual({ kind: 'stay' })
    expect(decideTour(null, NEWCOMER, 'next')).toEqual({ kind: 'stay' })
    expect(decideTour(null, NEWCOMER, 'skip')).toEqual({ kind: 'stay' })
  })

  it('fills the progress bar to the cards shown over those and the cards due', () => {
    const first: TourShowing = { card: card('a'), passed: 0, count: 8 }
    const last: TourShowing = { card: card('b'), passed: 7, count: 8 }
    expect(tourProgress(first)).toBe(1 / 8)
    expect(tourProgress(last)).toBe(1)
    expect(isLastCard(first)).toBe(false)
    expect(isLastCard(last)).toBe(true)
  })
})

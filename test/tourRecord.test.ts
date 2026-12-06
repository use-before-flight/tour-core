import { describe, expect, it } from 'bun:test'
import { cardsSeen, isNewcomer, isUnseen, readTourSeen } from '../src/index.js'
import type { TourCardSpec } from '../src/index.js'

const card = (id: string, revision: number): TourCardSpec => ({
  id,
  revision,
  title: 'A card',
  body: 'Its words.',
})

describe("the user's record of the tour", () => {
  it('keeps every sound entry', () => {
    expect({ ...readTourSeen({ search: 2, zoom: 1 }) }).toEqual({
      search: 2,
      zoom: 1,
    })
  })

  it('drops each unsound entry and keeps the rest', () => {
    const seen = readTourSeen({
      search: 1,
      zero: 0,
      negative: -2,
      fraction: 1.5,
      text: '1',
      Capital: 1,
      // The shape a record had before cards were marked one by one.
      canvas: { revision: 1, outcome: 'finished' },
    })
    expect({ ...seen }).toEqual({ search: 1 })
  })

  it('reads anything that is not a record as an empty one', () => {
    for (const raw of [null, undefined, 3, 'search', [1, 2]]) {
      expect(Object.keys(readTourSeen(raw))).toEqual([])
    }
  })

  it('lets nothing named for a prototype member in or out', () => {
    const seen = readTourSeen(JSON.parse('{"__proto__": 1, "constructor": 2}'))
    expect(Object.getPrototypeOf(seen)).toBeNull()
    expect({ ...seen }).toEqual({ constructor: 2 })
    expect(isUnseen(card('constructor', 3), seen)).toBe(true)
    expect(isUnseen(card('constructor', 1), readTourSeen({}))).toBe(true)
  })

  it('counts a card unseen until its own revision or a later one is marked', () => {
    const seen = readTourSeen({ search: 2 })
    expect(isUnseen(card('search', 3), seen)).toBe(true)
    expect(isUnseen(card('search', 2), seen)).toBe(false)
    expect(isUnseen(card('search', 1), seen)).toBe(false)
    expect(isUnseen(card('language', 1), seen)).toBe(true)
  })

  it('marks cards seen at their own revisions', () => {
    expect({ ...cardsSeen([card('search', 2), card('language', 1)]) }).toEqual({
      search: 2,
      language: 1,
    })
  })

  it('calls a user who has seen nothing a newcomer', () => {
    expect(isNewcomer(readTourSeen({}))).toBe(true)
    expect(isNewcomer(readTourSeen({ search: 1 }))).toBe(false)
  })
})

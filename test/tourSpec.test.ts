import { describe, expect, it } from 'bun:test'
import { isTourCard, tourCardFaults } from '../src/index.js'
import type { TourCardSpec } from '../src/index.js'

const card = (over: Partial<TourCardSpec> = {}): TourCardSpec => ({
  id: 'search',
  revision: 1,
  title: 'Search',
  body: 'Find anything by its name.',
  ...over,
})

describe("the rules a card's compiler cannot check", () => {
  it('finds no fault in sound cards', () => {
    expect(tourCardFaults([card(), card({ id: 'zoom', revision: 3 })])).toEqual(
      []
    )
  })

  it('names a card whose id is not lower-case letters, digits and hyphens', () => {
    for (const id of ['Search', '-search', 'search_two', '', 'a'.repeat(65)]) {
      expect(tourCardFaults([card({ id })])).toHaveLength(1)
    }
  })

  it('names a card whose revision is not a whole number from 1', () => {
    for (const revision of [0, -1, 1.5, Number.NaN]) {
      expect(tourCardFaults([card({ revision })])[0]).toContain('revision')
    }
  })

  it('names a card with no title or no words', () => {
    expect(tourCardFaults([card({ title: ' ' })])[0]).toContain('no title')
    expect(tourCardFaults([card({ body: '' })])[0]).toContain('no words')
  })

  it('names an id declared twice', () => {
    expect(tourCardFaults([card(), card({ title: 'Other' })])).toEqual([
      'Card "search" is declared more than once.',
    ])
  })
})

describe('the shape of a card', () => {
  it('is an id, a revision, a title and words, and perhaps a condition', () => {
    expect(isTourCard(card())).toBe(true)
    expect(isTourCard(card({ when: () => true }))).toBe(true)
    expect(isTourCard({ ...card(), when: undefined })).toBe(true)
  })

  it('is not anything else', () => {
    const { body: _body, ...wordless } = card()
    for (const value of [
      null,
      undefined,
      'search',
      1,
      [],
      () => {},
      wordless,
      { ...card(), revision: '1' },
      { ...card(), title: null },
      { ...card(), when: true },
    ]) {
      expect(isTourCard(value)).toBe(false)
    }
  })
})

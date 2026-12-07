import { describe, expect, it } from 'bun:test'
import {
  createTourStillness,
  TOUR_LOOK_MS,
  TOUR_STILL_MS,
} from '../src/index.js'
import type { DueCard, TourCardSpec, TourRect } from '../src/index.js'

const card = (id: string): TourCardSpec => ({
  id,
  revision: 1,
  title: id,
  body: `About ${id}.`,
})

const SYNC = card('sync')
const AIRCRAFT = card('aircraft')

const at = (top: number): TourRect => ({
  left: 10,
  top,
  width: 200,
  height: 50,
})

const due = (spec: TourCardSpec, rect: TourRect | null): DueCard[] => [
  { card: spec, rect },
]

// What a conductor's stillness answers at each look, a look every
// TOUR_LOOK_MS, for the cards due at each.
const looks = (seen: readonly DueCard[][]): boolean[] => {
  const isStill = createTourStillness()
  return seen.map((cards, n) => isStill(cards, n * TOUR_LOOK_MS))
}

describe('a due card shows only once its control is still', () => {
  it('looks ten times a second, and waits a fifth of a second', () => {
    expect(TOUR_STILL_MS).toBe(200)
    expect(TOUR_LOOK_MS).toBe(100)
  })

  it('is not still while the control moves, and is once it has stood still long enough', () => {
    expect(
      looks([
        due(SYNC, at(690)),
        due(SYNC, at(650)),
        due(SYNC, at(623)),
        due(SYNC, at(623)),
        due(SYNC, at(623)),
      ])
    ).toEqual([false, false, false, false, true])
  })

  it('takes a move within the same point as standing still', () => {
    expect(
      looks([due(SYNC, at(623.2)), due(SYNC, at(623.4)), due(SYNC, at(622.9))])
    ).toEqual([false, false, true])
  })

  it('starts again when the first due card changes', () => {
    expect(
      looks([
        due(AIRCRAFT, at(300)),
        due(AIRCRAFT, at(300)),
        due(AIRCRAFT, at(300)),
        due(SYNC, at(300)),
        due(SYNC, at(300)),
        due(SYNC, at(300)),
      ])
    ).toEqual([false, false, true, false, false, true])
  })

  it('takes a card that rings nothing as still while it stays first', () => {
    expect(looks([due(SYNC, null), due(SYNC, null), due(SYNC, null)])).toEqual([
      false,
      false,
      true,
    ])
  })

  it('starts again after a look with nothing due', () => {
    expect(
      looks([
        due(SYNC, at(300)),
        due(SYNC, at(300)),
        [],
        due(SYNC, at(300)),
        due(SYNC, at(300)),
        due(SYNC, at(300)),
      ])
    ).toEqual([false, false, false, false, false, true])
  })
})

import { afterEach, describe, expect, it, spyOn } from 'bun:test'
import {
  createTourStillness,
  TOUR_LOOK_MS,
  TOUR_RESTLESS_MS,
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

// The same, at the times given.
const looksAt = (seen: readonly [number, DueCard[]][]): boolean[] => {
  const isStill = createTourStillness()
  return seen.map(([now, cards]) => isStill(cards, now))
}

const warn = spyOn(console, 'warn').mockImplementation(() => {})

afterEach(() => {
  warn.mockClear()
})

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

  it('takes a move of less than a point as standing still across a half point', () => {
    expect(
      looks([
        due(SYNC, at(622.49)),
        due(SYNC, at(622.51)),
        due(SYNC, at(622.49)),
      ])
    ).toEqual([false, false, true])
    expect(
      looks([due(SYNC, at(622)), due(SYNC, at(622.5)), due(SYNC, at(622))])
    ).toEqual([false, false, true])
  })

  it('counts a drift of a point, a little at each look, as a move', () => {
    expect(
      looks([
        due(SYNC, at(100)),
        due(SYNC, at(100.6)),
        due(SYNC, at(101.2)),
        due(SYNC, at(101.2)),
        due(SYNC, at(101.2)),
      ])
    ).toEqual([false, false, false, false, true])
  })

  it('sees a move of a rectangle its measure moves in place', () => {
    const frame = { ...at(700) }
    const isStill = createTourStillness()
    const answers = [700, 600, 500, 400, 400, 400].map((top, n) => {
      frame.top = top
      return isStill(due(SYNC, frame), n * TOUR_LOOK_MS)
    })
    expect(answers).toEqual([false, false, false, false, false, true])
  })

  it('starts again after a pause in looking, which nothing watched', () => {
    expect(
      looksAt([
        [0, due(SYNC, at(300))],
        [100, due(SYNC, at(300))],
        [60000, due(SYNC, at(300))],
        [60100, due(SYNC, at(300))],
        [60200, due(SYNC, at(300))],
      ])
    ).toEqual([false, false, false, false, true])
    expect(
      looksAt([
        [0, due(SYNC, at(300))],
        [100, due(SYNC, at(300))],
        [300, due(SYNC, at(300))],
      ])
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

describe('a control that never stands still', () => {
  // A pulse that grows and shrinks a little at every look, for good.
  const pulsing = (looks: number): DueCard[][] =>
    Array.from({ length: looks }, (_, n) =>
      due(SYNC, { ...at(300), width: 200 + (n % 10) * 2 })
    )

  it('holds back every card, and warns once, naming its card', () => {
    const answers = looks(pulsing(TOUR_RESTLESS_MS / TOUR_LOOK_MS + 20))
    expect(answers.every((still) => !still)).toBe(true)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0]?.[0])).toContain('"sync"')
  })

  it('does not warn before it has kept moving that long', () => {
    looks(pulsing(TOUR_RESTLESS_MS / TOUR_LOOK_MS))
    expect(warn).not.toHaveBeenCalled()
  })

  it('does not warn of a control that stands still in time', () => {
    looks([
      ...pulsing(TOUR_RESTLESS_MS / TOUR_LOOK_MS - 10),
      ...Array.from({ length: 20 }, () => due(SYNC, at(300))),
    ])
    expect(warn).not.toHaveBeenCalled()
  })
})

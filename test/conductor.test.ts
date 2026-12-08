import { afterEach, describe, expect, it } from 'bun:test'
import {
  cardsSeen,
  createTourRegistry,
  createTourStillness,
  decideTour,
  dueCards,
  readTourSeen,
  showingRect,
  windowSight,
} from '../src/index.js'
import type {
  TourBetween,
  TourCardSpec,
  TourDecision,
  TourRegistry,
  TourSeen,
  TourShowing,
  TourSight,
} from '../src/index.js'

// A conductor as the README writes one, driven a look every 100 ms over a
// page the test moves. The suite's DOM performs no layout, so each
// control is handed its rectangle.

const card = (id: string): TourCardSpec => ({
  id,
  revision: 1,
  title: id,
  body: `About ${id}.`,
})

const SCREEN = { width: 1000, height: 800 }

afterEach(() => {
  document.body.replaceChildren()
})

// Controls at the given tops, all moved up by what `scrolled` answers.
const page = (tops: Record<string, number>, scrolled: () => number) => {
  const registry = createTourRegistry()
  for (const [id, top] of Object.entries(tops)) {
    const element = document.createElement('div')
    element.getBoundingClientRect = () =>
      DOMRect.fromRect({ x: 10, y: top - scrolled(), width: 200, height: 50 })
    document.body.append(element)
    registry.register({ card: card(id), element, ring: 'element' })
  }
  return registry
}

const conductor = (registry: TourRegistry) => {
  const isStill = createTourStillness()
  let tour: TourShowing | TourBetween | null = null
  let seen: TourSeen = readTourSeen({})
  const shown: string[] = []
  const apply = (decision: TourDecision, now: number) => {
    if (decision.kind === 'stay') return
    seen = { ...seen, ...cardsSeen(decision.marks) }
    if (decision.kind === 'show') {
      const { card, passed, count } = decision.showing
      shown.push(`${card.id}, ${passed + 1} of ${count}, at ${now}`)
      tour = decision.showing
    }
    if (decision.kind === 'withdraw') tour = decision.between
    if (decision.kind === 'end') tour = null
  }
  const due = (sight: TourSight) => dueCards(registry.items(), seen, sight)
  const look = (sight: TourSight, now: number) => {
    const found = due(sight)
    const still = isStill(found, now)
    const showing = tour !== null && 'card' in tour
    if (!showing && !still && found.length > 0) return
    apply(
      decideTour(
        tour,
        found.map(({ card }) => card),
        'look'
      ),
      now
    )
  }
  const next = (now: number) => {
    const found = due(windowSight(SCREEN))
    apply(
      decideTour(
        tour,
        found.map(({ card }) => card),
        'next'
      ),
      now
    )
  }
  // A look on the timer while no card shows; while one does, a look only
  // when it has gone, with the measure that saw it go.
  const tick = (now: number) => {
    const sight = windowSight(SCREEN)
    if (tour !== null && 'card' in tour) {
      if (showingRect(registry.items(), tour.card.id, sight) === undefined) {
        look(sight, now)
      }
    } else {
      look(sight, now)
    }
  }
  return { tick, next, shown }
}

describe('a conductor written from the README', () => {
  it('withdraws a card the page carries out of sight, and shows the next once the page rests', () => {
    let scrolled = 0
    const registry = page({ a: 100, b: 400, c: 700 }, () => scrolled)
    const { tick, shown } = conductor(registry)
    for (let now = 0; now <= 2000; now += 100) {
      // Something moves the page up 120 points a look, from 500 to 900.
      if (now >= 500 && now < 1000) scrolled += 120
      tick(now)
    }
    expect(shown).toEqual(['a, 1 of 3, at 200', 'c, 1 of 1, at 1100'])
  })

  it('keeps the progress when the next card shows', () => {
    let scrolled = 0
    const registry = page({ a: 100, b: 300, c: 500, d: 1500 }, () => scrolled)
    const { tick, next, shown } = conductor(registry)
    for (let now = 0; now <= 2000; now += 100) {
      // The page jumps once, at 500, carrying b out of sight.
      if (now === 500) scrolled = 320
      tick(now)
      if (now === 300) next(now)
    }
    expect(shown).toEqual([
      'a, 1 of 3, at 200',
      'b, 2 of 3, at 300',
      'c, 2 of 2, at 700',
    ])
  })
})

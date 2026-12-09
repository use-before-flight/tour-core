import { afterEach, describe, expect, it } from 'bun:test'
import {
  cardsSeen,
  createTourRegistry,
  decideTour,
  dueCards,
  readTourSeen,
  showingRect,
  windowSight,
} from '../src/index.js'
import type {
  TourCardSpec,
  TourEvent,
  TourRegistry,
  TourSeen,
  TourShowing,
  TourSight,
} from '../src/index.js'

// A conductor an application could write, driven a look every 100 ms over
// a page the test moves: while no card shows, it looks at every tick, and
// shows the first due card at once; while one shows, it looks only when
// showingRect says the card has gone, with the measure that said so; and
// it decides Next at once. The suite's DOM performs no layout, so each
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
  let showing: TourShowing | null = null
  let seen: TourSeen = readTourSeen({})
  const shown: string[] = []
  const decide = (event: TourEvent, sight: TourSight, now: number) => {
    const due = dueCards(registry.items(), seen, sight)
    const decision = decideTour(
      showing,
      due.map(({ card }) => card),
      event
    )
    if (decision.kind === 'stay') return
    seen = { ...seen, ...cardsSeen(decision.marks) }
    if (decision.kind === 'show') {
      const { card, passed, count } = decision.showing
      shown.push(`${card.id}, ${passed + 1} of ${count}, at ${now}`)
      showing = decision.showing
    } else {
      showing = null
    }
  }
  // A look on the timer while no card shows; while one does, a look only
  // when it has gone, with the measure that saw it go.
  const tick = (now: number) => {
    const sight = windowSight(SCREEN)
    if (
      showing === null ||
      showingRect(registry.items(), showing.card.id, sight) === undefined
    ) {
      decide('look', sight, now)
    }
  }
  const next = (now: number) => decide('next', windowSight(SCREEN), now)
  const ring = () =>
    showing === null
      ? undefined
      : showingRect(registry.items(), showing.card.id, windowSight(SCREEN))
  return { tick, next, ring, shown }
}

describe('a conductor looking on a timer', () => {
  it('shows a card at the first look that finds it due, and its ring follows the page as it moves', () => {
    let scrolled = 0
    const registry = page({ a: 300 }, () => scrolled)
    const { tick, ring, shown } = conductor(registry)
    for (let now = 0; now <= 500; now += 100) {
      tick(now)
      scrolled += 10
    }
    expect(shown).toEqual(['a, 1 of 1, at 0'])
    expect(ring()).toMatchObject({ top: 240 })
  })

  it('withdraws a card the page carries out of sight, and shows the next in its place', () => {
    let scrolled = 0
    const registry = page({ a: 100, b: 400, c: 700 }, () => scrolled)
    const { tick, shown } = conductor(registry)
    for (let now = 0; now <= 2000; now += 100) {
      // Scrolled 120 points a look from 500, carrying a out of sight at
      // 500 and b at 800, so each card showing gives way to the next.
      if (now >= 500 && now < 1000) scrolled += 120
      tick(now)
    }
    expect(shown).toEqual([
      'a, 1 of 3, at 0',
      'b, 1 of 2, at 500',
      'c, 1 of 1, at 800',
    ])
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
      'a, 1 of 3, at 0',
      'b, 2 of 3, at 300',
      'c, 2 of 2, at 500',
    ])
  })
})

import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import {
  cardsSeen,
  createTourRegistry,
  decideTour,
  dueCards,
  isNewcomer,
  readTourSeen,
  showingItem,
} from '../src/index.js'
import type {
  TourCardSpec,
  TourRect,
  TourRegistry,
  TourRing,
} from '../src/index.js'

// Page order is the DOM's own; the rectangles are handed in, because the
// suite's DOM performs no layout.

const card = (id: string, over: Partial<TourCardSpec> = {}): TourCardSpec => ({
  id,
  revision: 1,
  title: id,
  body: `About ${id}.`,
  ...over,
})

const SIZED: TourRect = { left: 10, top: 20, width: 30, height: 40 }
const NO_SIZE: TourRect = { left: 0, top: 0, width: 0, height: 0 }

let root = document.createElement('div')

beforeEach(() => {
  root = document.createElement('div')
  document.body.append(root)
})

afterEach(() => {
  root.remove()
})

const element = (rect: TourRect, parent: HTMLElement = root): HTMLElement => {
  const el = document.createElement('div')
  el.getBoundingClientRect = () =>
    DOMRect.fromRect({
      x: rect.left,
      y: rect.top,
      width: rect.width,
      height: rect.height,
    })
  parent.append(el)
  return el
}

const add = (
  reg: TourRegistry,
  spec: TourCardSpec,
  el: HTMLElement,
  ring: TourRing = 'element'
) => reg.register({ card: spec, element: el, ring })

const ids = (reg: TourRegistry, raw: unknown = {}) =>
  dueCards(reg.items(), readTourSeen(raw)).map((due) => due.card.id)

describe('which cards are due, in what order', () => {
  it('orders them as the page draws their elements, an element before what it holds', () => {
    const reg = createTourRegistry()
    const screen = element(SIZED)
    const footer = element(SIZED)
    const main = element(SIZED, screen)
    const badge = element(SIZED, main)
    // Registered in an order of their own, as controls mount.
    add(reg, card('footer'), footer)
    add(reg, card('badge'), badge)
    add(reg, card('welcome'), screen, 'nothing')
    add(reg, card('canvas'), main)
    expect(ids(reg)).toEqual(['welcome', 'canvas', 'badge', 'footer'])
  })

  it('counts a control drawn anywhere, on the screen or off it', () => {
    const reg = createTourRegistry()
    add(reg, card('beyond'), element({ ...SIZED, left: 5000 }))
    add(reg, card('above'), element({ ...SIZED, top: -500 }))
    expect(ids(reg)).toEqual(['beyond', 'above'])
  })

  it('leaves out a control with no size, until it has one', () => {
    const reg = createTourRegistry()
    let rect = NO_SIZE
    const hidden = element(NO_SIZE)
    hidden.getBoundingClientRect = () => DOMRect.fromRect({ ...rect })
    add(reg, card('hidden'), hidden)
    expect(ids(reg)).toEqual([])
    rect = { ...SIZED, width: 0 }
    expect(ids(reg)).toEqual(['hidden'])
  })

  it('counts a card that rings nothing for as long as it is registered', () => {
    const reg = createTourRegistry()
    const unregister = add(reg, card('welcome'), element(NO_SIZE), 'nothing')
    expect(dueCards(reg.items(), readTourSeen({}))).toEqual([
      { card: card('welcome'), rect: null },
    ])
    unregister()
    expect(ids(reg)).toEqual([])
  })

  it('leaves out a card seen at its revision, and brings back a revised one', () => {
    const reg = createTourRegistry()
    add(reg, card('search', { revision: 2 }), element(SIZED))
    add(reg, card('save'), element(SIZED))
    expect(ids(reg, { search: 1, save: 1 })).toEqual(['search'])
    expect(ids(reg, { search: 2, save: 1 })).toEqual([])
  })

  it('leaves out a card whose condition does not hold', () => {
    const reg = createTourRegistry()
    add(reg, card('welcome', { when: isNewcomer }), element(SIZED), 'nothing')
    expect(ids(reg)).toEqual(['welcome'])
    expect(ids(reg, { search: 1 })).toEqual([])
  })

  it('rings what a function measures, and counts it only while it measures something', () => {
    const reg = createTourRegistry()
    let measured: TourRect | null = null
    add(reg, card('badge'), element(NO_SIZE), () => measured)
    expect(ids(reg)).toEqual([])
    measured = NO_SIZE
    expect(ids(reg)).toEqual([])
    measured = SIZED
    expect(dueCards(reg.items(), readTourSeen({}))[0]?.rect).toEqual(SIZED)
  })

  it('rings the whole control', () => {
    const reg = createTourRegistry()
    const panel: TourRect = { left: 0, top: 600, width: 300, height: 1236 }
    add(reg, card('filters'), element(panel))
    expect(dueCards(reg.items(), readTourSeen({}))[0]?.rect).toEqual(
      expect.objectContaining(panel)
    )
  })

  it('declares one card for a control drawn twice, placed by the first drawn in the page', () => {
    const reg = createTourRegistry()
    const hidden = element(NO_SIZE)
    const first = element({ ...SIZED, left: 1 })
    const second = element({ ...SIZED, left: 2 })
    add(reg, card('search'), second)
    add(reg, card('search'), first)
    add(reg, card('search'), hidden)
    const due = dueCards(reg.items(), readTourSeen({}))
    expect(due.map((d) => d.card.id)).toEqual(['search'])
    expect(due[0]?.rect?.left).toBe(1)
  })
})

describe('the card showing', () => {
  it('is found by its first drawn registration in page order, with its element and what it rings', () => {
    const reg = createTourRegistry()
    const first = element({ ...SIZED, left: 1 })
    const second = element({ ...SIZED, left: 2 })
    add(reg, card('search'), second)
    add(reg, card('search'), first)
    const found = showingItem(reg.items(), 'search')
    expect(found?.item.element === first).toBe(true)
    expect(found?.rect?.left).toBe(1)
  })

  it('rings nothing for a card that rings nothing', () => {
    const reg = createTourRegistry()
    add(reg, card('welcome'), element(NO_SIZE), 'nothing')
    expect(showingItem(reg.items(), 'welcome')?.rect).toBeNull()
  })

  it('is gone once no registration of it is drawn', () => {
    const reg = createTourRegistry()
    const unregister = add(reg, card('search'), element(SIZED))
    add(reg, card('search'), element(NO_SIZE))
    expect(showingItem(reg.items(), 'search')).not.toBeUndefined()
    unregister()
    expect(showingItem(reg.items(), 'search')).toBeUndefined()
  })
})

describe('Skip', () => {
  it('marks every card whose control is drawn, on the screen or off it, and no other', () => {
    const reg = createTourRegistry()
    add(reg, card('search'), element(SIZED))
    add(reg, card('help'), element({ ...SIZED, top: 5000 }))
    add(reg, card('hidden'), element(NO_SIZE))
    const due = dueCards(reg.items(), readTourSeen({})).map((d) => d.card)
    const decision = decideTour(
      { card: card('search'), passed: 0, count: 2 },
      due,
      'skip'
    )
    const marks = decision.kind === 'end' ? decision.marks : []
    expect(Object.keys(cardsSeen(marks))).toEqual(['search', 'help'])
  })
})

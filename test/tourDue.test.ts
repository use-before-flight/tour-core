import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import {
  createTourRegistry,
  dueCards,
  isNewcomer,
  readTourSeen,
  showingRect,
} from '../src/index.js'
import type { TourCardSpec, TourRect, TourRing } from '../src/index.js'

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

const domRect = (rect: TourRect): DOMRect =>
  DOMRect.fromRect({
    x: rect.left,
    y: rect.top,
    width: rect.width,
    height: rect.height,
  })

const element = (rect: TourRect, parent: HTMLElement = root): HTMLElement => {
  const el = document.createElement('div')
  el.getBoundingClientRect = () => domRect(rect)
  parent.append(el)
  return el
}

const registry = () => createTourRegistry()

const add = (
  reg: ReturnType<typeof registry>,
  spec: TourCardSpec,
  el: HTMLElement,
  ring: TourRing = 'element'
) => reg.register({ card: spec, element: el, ring })

const ids = (reg: ReturnType<typeof registry>, raw: unknown = {}) =>
  dueCards(reg.items(), readTourSeen(raw)).map((due) => due.card.id)

describe('which cards are due, in what order', () => {
  it('orders them as the page draws their elements, an element before what it holds', () => {
    const reg = registry()
    const screen = element(SIZED)
    const footer = element(SIZED)
    const main = document.createElement('div')
    screen.append(main)
    main.getBoundingClientRect = () => domRect(SIZED)
    const badge = element(SIZED, main)
    // Registered in an order of their own, as controls mount.
    add(reg, card('footer'), footer)
    add(reg, card('badge'), badge)
    add(reg, card('welcome'), screen, 'nothing')
    add(reg, card('canvas'), main)
    expect(ids(reg)).toEqual(['welcome', 'canvas', 'badge', 'footer'])
  })

  it('leaves out a card seen at its revision, and brings back a revised one', () => {
    const reg = registry()
    add(reg, card('search', { revision: 2 }), element(SIZED))
    add(reg, card('save'), element(SIZED))
    expect(ids(reg, { search: 1, save: 1 })).toEqual(['search'])
    expect(ids(reg, { search: 2, save: 1 })).toEqual([])
  })

  it('leaves out a card whose condition does not hold', () => {
    const reg = registry()
    add(reg, card('welcome', { when: isNewcomer }), element(SIZED), 'nothing')
    expect(ids(reg)).toEqual(['welcome'])
    expect(ids(reg, { search: 1 })).toEqual([])
  })

  it('counts a control drawn at some size, on the screen or off it', () => {
    const reg = registry()
    add(reg, card('hidden'), element(NO_SIZE))
    add(
      reg,
      card('off-screen'),
      element({ left: 5000, top: 0, width: 10, height: 10 })
    )
    add(reg, card('line'), element({ left: 0, top: 0, width: 0, height: 4 }))
    expect(ids(reg)).toEqual(['off-screen', 'line'])
  })

  it('rings what a function measures, and counts it drawn only while it measures something', () => {
    const reg = registry()
    let measured: TourRect | null = null
    add(reg, card('badge'), element(NO_SIZE), () => measured)
    expect(ids(reg)).toEqual([])
    measured = SIZED
    expect(dueCards(reg.items(), readTourSeen({}))[0]?.rect).toEqual(SIZED)
  })

  it('declares one card for a control drawn twice, placed by the first in the page', () => {
    const reg = registry()
    const first = element({ ...SIZED, left: 1 })
    const second = element({ ...SIZED, left: 2 })
    add(reg, card('search'), second)
    add(reg, card('search'), first)
    const due = dueCards(reg.items(), readTourSeen({}))
    expect(due.map((d) => d.card.id)).toEqual(['search'])
    expect(due[0]?.rect?.left).toBe(1)
    expect(showingRect(reg.items(), 'search')?.left).toBe(1)
  })

  it('says when a showing card has gone with its control', () => {
    const reg = registry()
    const unregister = add(reg, card('search'), element(SIZED))
    add(reg, card('welcome'), element(NO_SIZE), 'nothing')
    expect(showingRect(reg.items(), 'search')).toEqual(
      expect.objectContaining({ left: 10 })
    )
    expect(showingRect(reg.items(), 'welcome')).toBeNull()
    unregister()
    expect(showingRect(reg.items(), 'search')).toBeUndefined()
  })
})

describe("the page's registry", () => {
  it('tells its listeners of every change, and only of changes', () => {
    const reg = registry()
    let heard = 0
    const stop = reg.subscribe(() => {
      heard += 1
    })
    const unregister = add(reg, card('search'), element(SIZED))
    expect(reg.version()).toBe(1)
    unregister()
    unregister()
    expect(heard).toBe(2)
    expect(reg.items()).toEqual([])
    stop()
    add(reg, card('search'), element(SIZED))
    expect(heard).toBe(2)
  })
})

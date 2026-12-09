import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import {
  anyUnseen,
  cardsSeen,
  createTourRegistry,
  decideTour,
  dueCards,
  isNewcomer,
  readTourSeen,
  showingRect,
  windowSight,
} from '../src/index.js'
import type {
  TourCardSpec,
  TourItem,
  TourRect,
  TourRing,
  TourSight,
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

const SCREEN = { width: 1000, height: 800 }
const IN_WINDOW = windowSight(SCREEN)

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

// Once every microtask queued so far, and every one those queue, has run.
const settled = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0)
  })

const add = (
  reg: ReturnType<typeof registry>,
  spec: TourCardSpec,
  el: HTMLElement,
  ring: TourRing = 'element'
) => reg.register({ card: spec, element: el, ring })

const ids = (
  reg: ReturnType<typeof registry>,
  raw: unknown = {},
  sight: TourSight = IN_WINDOW
) => dueCards(reg.items(), readTourSeen(raw), sight).map((due) => due.card.id)

// A control of the given size whose top edge is `inSight` points above
// the window's foot.
const atFoot = (inSight: number, size = 100): TourRect => ({
  left: 10,
  top: SCREEN.height - inSight,
  width: size,
  height: size,
})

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

  it('rings what a function measures, and counts it only while it measures something in sight', () => {
    const reg = registry()
    let measured: TourRect | null = null
    add(reg, card('badge'), element(NO_SIZE), () => measured)
    expect(ids(reg)).toEqual([])
    measured = { ...SIZED, left: 5000 }
    expect(ids(reg)).toEqual([])
    measured = SIZED
    expect(dueCards(reg.items(), readTourSeen({}), IN_WINDOW)[0]?.rect).toEqual(
      SIZED
    )
  })

  it('declares one card for a control drawn twice, placed by the first in the page', () => {
    const reg = registry()
    const first = element({ ...SIZED, left: 1 })
    const second = element({ ...SIZED, left: 2 })
    add(reg, card('search'), second)
    add(reg, card('search'), first)
    const due = dueCards(reg.items(), readTourSeen({}), IN_WINDOW)
    expect(due.map((d) => d.card.id)).toEqual(['search'])
    expect(due[0]?.rect?.left).toBe(1)
    expect(showingRect(reg.items(), 'search', IN_WINDOW)?.left).toBe(1)
  })

  it('says when a showing card has gone with its control', () => {
    const reg = registry()
    const unregister = add(reg, card('search'), element(SIZED))
    add(reg, card('welcome'), element(NO_SIZE), 'nothing')
    expect(showingRect(reg.items(), 'search', IN_WINDOW)).toEqual(
      expect.objectContaining({ left: 10 })
    )
    expect(showingRect(reg.items(), 'welcome', IN_WINDOW)).toBeNull()
    unregister()
    expect(showingRect(reg.items(), 'search', IN_WINDOW)).toBeUndefined()
  })
})

// A control of the given size, `inSight` points of it inside the
// window's left or right edge.
const atSide = (
  side: 'left' | 'right',
  inSight: number,
  size = 100
): TourRect => ({
  left: side === 'right' ? SCREEN.width - inSight : inSight - size,
  top: 20,
  width: size,
  height: size,
})

describe('a card is due only while its control is in sight', () => {
  it('leaves out a control outside the window, or with no size', () => {
    const reg = registry()
    add(reg, card('beyond'), element({ ...SIZED, left: 5000 }))
    add(reg, card('above'), element({ ...SIZED, top: -500 }))
    add(reg, card('hidden'), element(NO_SIZE))
    expect(ids(reg)).toEqual([])
  })

  it('needs 44 points of a control across and down', () => {
    const reg = registry()
    add(reg, card('tall'), element(atFoot(43)))
    expect(ids(reg)).toEqual([])

    const more = registry()
    add(more, card('tall'), element(atFoot(44)))
    expect(ids(more)).toEqual(['tall'])
  })

  it('needs 44 points of a control across, at either side', () => {
    for (const side of ['left', 'right'] as const) {
      const reg = registry()
      add(reg, card('wide'), element(atSide(side, 43)))
      expect(ids(reg)).toEqual([])

      const more = registry()
      add(more, card('wide'), element(atSide(side, 44)))
      expect(ids(more)).toEqual(['wide'])
    }
  })

  it('needs all of a control narrower than 44 points across', () => {
    const reg = registry()
    add(reg, card('star'), element(atSide('right', 23, 24)))
    expect(ids(reg)).toEqual([])

    const whole = registry()
    add(whole, card('star'), element(atSide('right', 24, 24)))
    expect(ids(whole)).toEqual(['star'])
  })

  it('counts a line with height and no width, or width and no height', () => {
    const reg = registry()
    add(reg, card('rule'), element({ left: 10, top: 20, width: 0, height: 4 }))
    add(reg, card('bar'), element({ left: 10, top: 40, width: 4, height: 0 }))
    expect(ids(reg)).toEqual(['rule', 'bar'])
  })

  it("leaves out a line lying against the window's right edge or foot", () => {
    const reg = registry()
    add(
      reg,
      card('rule'),
      element({ left: 1000, top: 20, width: 0, height: 100 })
    )
    add(
      reg,
      card('bar'),
      element({ left: 10, top: 800, width: 100, height: 0 })
    )
    expect(ids(reg)).toEqual([])
  })

  it("leaves out a control under a point across that only touches the window's edge from outside", () => {
    const reg = registry()
    add(
      reg,
      card('hairline'),
      element({ left: -0.5, top: 20, width: 0.5, height: 20 })
    )
    expect(ids(reg)).toEqual([])
  })

  it('needs all of a control smaller than 44 points', () => {
    const reg = registry()
    add(reg, card('star'), element(atFoot(23, 24)))
    expect(ids(reg)).toEqual([])

    const whole = registry()
    add(whole, card('star'), element(atFoot(24, 24)))
    expect(ids(whole)).toEqual(['star'])
  })

  // Its part in sight measures 24.299999999999997 across and down.
  it('counts a control wholly in sight whose part measures a hair short of it', () => {
    const reg = registry()
    add(
      reg,
      card('star'),
      element({ left: 8, top: 8, width: 24.3, height: 24.3 })
    )
    expect(ids(reg)).toEqual(['star'])
  })

  // At a zoom of 1.1, a browser answers the window as 1000 by 801 whole
  // pixels, and places a footer fixed to its foot from 761.167 to 801.167,
  // and a button 44 wide fixed to its right edge from 956.083 to 1000.083.
  it("counts a control flush with the window's edge that a browser places a fraction past it", () => {
    const reg = registry()
    add(
      reg,
      card('footer'),
      element({ left: 0, top: 761.167, width: 1000, height: 40 })
    )
    add(
      reg,
      card('menu'),
      element({ left: 956.083, top: 0, width: 44, height: 44 })
    )
    expect(ids(reg, {}, windowSight({ width: 1000, height: 801 }))).toEqual([
      'footer',
      'menu',
    ])
  })

  it('takes the window from a size that answers through getters, and only its size', () => {
    const reg = registry()
    add(reg, card('search'), element(SIZED))
    const viewport = DOMRect.fromRect({
      x: 300,
      y: 300,
      width: SCREEN.width,
      height: SCREEN.height,
    })
    expect(ids(reg, {}, windowSight(viewport))).toEqual(['search'])
  })

  it('does not measure a control with no size', () => {
    const reg = registry()
    add(reg, card('hidden'), element(NO_SIZE))
    add(reg, card('search'), element(SIZED))
    const measured: string[] = []
    const counting: TourSight = (item, rect) => {
      measured.push(item.card.id)
      return IN_WINDOW(item, rect)
    }
    expect(ids(reg, {}, counting)).toEqual(['search'])
    expect(measured).toEqual(['search'])
  })

  it("follows the application's own measure of sight", () => {
    const reg = registry()
    add(reg, card('covered'), element({ ...SIZED, top: 300 }))
    expect(ids(reg, {}, () => null)).toEqual([])
    expect(ids(reg)).toEqual(['covered'])
  })

  it('hands the measure the item and the whole of what it rings', () => {
    const reg = registry()
    const el = element(SIZED)
    add(reg, card('search'), el)
    const asked: { item: TourItem; rect: TourRect }[] = []
    ids(reg, {}, (item, rect) => {
      asked.push({ item, rect })
      return rect
    })
    expect(asked).toHaveLength(1)
    expect(asked[0]?.item.element === el).toBe(true)
    expect(asked[0]?.rect).toEqual(expect.objectContaining(SIZED))
  })

  it('counts a card that rings nothing for as long as it is registered', () => {
    const reg = registry()
    add(reg, card('welcome'), element(NO_SIZE), 'nothing')
    expect(ids(reg, {}, () => null)).toEqual(['welcome'])
  })

  it('rings the whole control, even where part of it is out of sight', () => {
    const reg = registry()
    const panel: TourRect = { left: 0, top: 600, width: 300, height: 1236 }
    add(reg, card('filters'), element(panel))
    const [due] = dueCards(reg.items(), readTourSeen({}), IN_WINDOW)
    expect(due?.rect).toEqual(expect.objectContaining(panel))
    expect(showingRect(reg.items(), 'filters', IN_WINDOW)).toEqual(
      expect.objectContaining(panel)
    )
  })

  it('places a card drawn twice by the first in the page that is in sight', () => {
    const reg = registry()
    const first = element({ ...SIZED, top: -200 })
    const second = element({ ...SIZED, top: 300 })
    add(reg, card('favourite'), second)
    add(reg, card('favourite'), first)
    const due = dueCards(reg.items(), readTourSeen({}), IN_WINDOW)
    expect(due.map((d) => d.rect?.top)).toEqual([300])
    expect(showingRect(reg.items(), 'favourite', IN_WINDOW)?.top).toBe(300)
  })

  it('says when a showing card has gone out of sight', () => {
    const reg = registry()
    let rect = SIZED
    const el = element(SIZED)
    el.getBoundingClientRect = () => domRect(rect)
    add(reg, card('sync'), el)
    expect(showingRect(reg.items(), 'sync', IN_WINDOW)).toEqual(
      expect.objectContaining(SIZED)
    )
    rect = { ...SIZED, top: 900 }
    expect(showingRect(reg.items(), 'sync', IN_WINDOW)).toBeUndefined()
  })

  it('puts in page order only the controls in sight', () => {
    const reg = registry()
    for (const top of [900, 1000, 1100]) {
      const row = element({ ...SIZED, top })
      row.compareDocumentPosition = () => {
        throw new Error('a row out of sight was put in order')
      }
      add(reg, card('favourite'), row)
    }
    add(reg, card('search'), element(SIZED))
    add(reg, card('save'), element(SIZED))
    expect(ids(reg)).toEqual(['search', 'save'])
  })
})

describe('Skip', () => {
  it('marks only the cards due, so a card out of sight shows once it comes into sight', () => {
    const reg = registry()
    let scrolled = 0
    const control = (top: number) => {
      const el = element(SIZED)
      el.getBoundingClientRect = () =>
        domRect({ ...SIZED, top: top - scrolled })
      return el
    }
    add(reg, card('search'), control(100))
    add(reg, card('help'), control(1200))
    const due = (raw: unknown) =>
      dueCards(reg.items(), readTourSeen(raw), IN_WINDOW).map((d) => d.card)
    const decision = decideTour(
      { card: card('search'), passed: 0, count: 1 },
      due({}),
      'skip'
    )
    const marks = decision.kind === 'end' ? decision.marks : []
    expect(marks.map((c) => c.id)).toEqual(['search'])
    const seen = cardsSeen(marks)
    expect(anyUnseen(reg.items(), seen)).toBe(true)
    scrolled = 600
    expect(due(seen).map((c) => c.id)).toEqual(['help'])
  })
})

describe('whether any registered card is unseen', () => {
  it('is while one is unseen and its condition holds, in sight or not', () => {
    const reg = registry()
    add(reg, card('sync'), element({ ...SIZED, top: 900 }))
    add(reg, card('welcome', { when: isNewcomer }), element(SIZED), 'nothing')
    expect(anyUnseen(reg.items(), readTourSeen({}))).toBe(true)
    expect(anyUnseen(reg.items(), readTourSeen({ welcome: 1 }))).toBe(true)
    expect(anyUnseen(reg.items(), readTourSeen({ sync: 1 }))).toBe(false)
  })

  it('is not with nothing registered', () => {
    expect(anyUnseen([], readTourSeen({}))).toBe(false)
  })
})

describe("the page's registry", () => {
  it('tells its listeners once a change is done, once for however many, and only of changes', async () => {
    const reg = registry()
    let heard = 0
    const stop = reg.subscribe(() => {
      heard += 1
    })
    const search = add(reg, card('search'), element(SIZED))
    const help = add(reg, card('help'), element(SIZED))
    expect(reg.version()).toBe(2)
    expect(heard).toBe(0)
    await settled()
    expect(heard).toBe(1)
    search()
    search()
    help()
    await settled()
    expect(heard).toBe(2)
    expect(reg.version()).toBe(4)
    expect(reg.items()).toEqual([])
    stop()
    add(reg, card('search'), element(SIZED))
    await settled()
    expect(heard).toBe(2)
  })

  it('leaves out, and forgets, a card, box or layer whose element has left the page', () => {
    const reg = registry()
    const gone = element(SIZED)
    add(reg, card('search'), gone)
    reg.registerClipBox(gone)
    reg.registerLayer(gone)
    const version = reg.version()
    gone.remove()
    expect(reg.items()).toEqual([])
    expect(reg.clipBoxes()).toEqual([])
    expect(reg.layers()).toEqual([])
    expect(reg.version()).toBe(version)
    root.append(gone)
    expect(reg.items()).toEqual([])
    expect(reg.clipBoxes()).toEqual([])
    expect(reg.layers()).toEqual([])
  })

  it('tells its listeners of a later change, though the microtask of an earlier one never ran', async () => {
    const reg = registry()
    let heard = 0
    reg.subscribe(() => {
      heard += 1
    })
    // Held and dropped, as Jest's fake timers drop what they hold when
    // they are cleared.
    const queueMicrotask = globalThis.queueMicrotask
    globalThis.queueMicrotask = () => {}
    try {
      add(reg, card('search'), element(SIZED))
    } finally {
      globalThis.queueMicrotask = queueMicrotask
    }
    add(reg, card('help'), element(SIZED))
    await settled()
    expect(heard).toBe(1)
  })

  it('tells every listener though one throws, and then throws its error', () => {
    const reg = registry()
    const heard: string[] = []
    reg.subscribe(() => {
      heard.push('first')
      throw new Error('a look failed')
    })
    reg.subscribe(() => {
      heard.push('second')
    })
    const queued: (() => void)[] = []
    const queueMicrotask = globalThis.queueMicrotask
    globalThis.queueMicrotask = (callback) => {
      queued.push(callback)
    }
    const runQueued = () => {
      for (let next = queued.shift(); next; next = queued.shift()) next()
    }
    try {
      add(reg, card('search'), element(SIZED))
      expect(runQueued).toThrow('a look failed')
    } finally {
      globalThis.queueMicrotask = queueMicrotask
    }
    expect(heard).toEqual(['first', 'second'])
  })

  it('tells its listeners of boxes and layers too', async () => {
    const reg = registry()
    let heard = 0
    reg.subscribe(() => {
      heard += 1
    })
    const box = reg.registerClipBox(element(SIZED))
    await settled()
    const layer = reg.registerLayer(element(SIZED))
    await settled()
    box()
    layer()
    await settled()
    expect(heard).toBe(3)
    expect(reg.version()).toBe(4)
  })
})

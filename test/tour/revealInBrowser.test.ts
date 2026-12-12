import { afterEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { TOUR_CARD_GAP } from '../../src/index.js'
import { revealInBrowser } from '../../src/tour/revealInBrowser.js'
import { at, testLayout } from '../layout.js'

testLayout()

const added: Element[] = []

afterEach(() => {
  for (const node of added.splice(0)) node.remove()
})

type Scrolled = { left?: number; top?: number; behavior?: ScrollBehavior }

// A box whose content runs past it, as a browser lays it out: where it
// lies, how much of it shows, how much it holds, and where it is
// scrolled to.
const box = (
  rect: string,
  overflow: string,
  { client = [200, 300], content = [200, 1000], scrolled = [0, 0] } = {}
) => {
  const node = document.createElement('div')
  node.dataset.rect = rect
  node.style.overflowX = overflow
  node.style.overflowY = overflow
  const measures = {
    clientLeft: 0,
    clientTop: 0,
    clientWidth: client[0],
    clientHeight: client[1],
    scrollWidth: content[0],
    scrollHeight: content[1],
    scrollLeft: scrolled[0],
    scrollTop: scrolled[1],
  }
  for (const [name, value] of Object.entries(measures)) {
    Object.defineProperty(node, name, { value })
  }
  const scrollBy = mock((_to: Scrolled) => {})
  Object.defineProperty(node, 'scrollBy', { value: scrollBy })
  return { node, scrollBy }
}

const control = (rect: string, style: Partial<CSSStyleDeclaration> = {}) => {
  const node = document.createElement('div')
  node.dataset.rect = rect
  Object.assign(node.style, style)
  return node
}

// Each node held by the one before it, the outermost first.
const nest = (...nodes: Element[]) => {
  nodes.reduce((holder, node) => {
    holder.append(node)
    return node
  })
  const [outer] = nodes
  if (outer !== undefined) {
    document.body.append(outer)
    added.push(outer)
  }
}

describe('revealing a control in a browser', () => {
  it('scrolls the box that holds it by as little as brings it in, with the gap to spare', () => {
    const list = box(at(0, 0, 200, 300), 'auto')
    const row = control(at(0, 400, 200, 40))
    nest(list.node, row)
    revealInBrowser(row)
    expect(list.scrollBy.mock.calls).toEqual([
      [{ left: 0, top: 440 + TOUR_CARD_GAP - 300, behavior: 'smooth' }],
    ])
  })

  it('scrolls back to a control above the box, and not at all for one in view with the gap', () => {
    const list = box(at(0, 0, 200, 300), 'auto', { scrolled: [0, 500] })
    const above = control(at(0, -100, 200, 40))
    nest(list.node, above)
    revealInBrowser(above)
    expect(list.scrollBy.mock.calls[0]?.[0].top).toBe(-100 - TOUR_CARD_GAP)
    const inView = control(at(0, 100, 200, 40))
    list.node.append(inView)
    revealInBrowser(inView)
    expect(list.scrollBy).toHaveBeenCalledTimes(1)
  })

  it('scrolls no further than the box’s content goes', () => {
    const list = box(at(0, 0, 200, 300), 'auto', { scrolled: [0, 690] })
    const row = control(at(0, 400, 200, 40))
    nest(list.node, row)
    revealInBrowser(row)
    expect(list.scrollBy.mock.calls[0]?.[0].top).toBe(700 - 690)
  })

  it('leaves a control longer than its box while its start is in view, and otherwise brings its start in', () => {
    const pane = box(at(0, 0, 200, 300), 'auto', {
      content: [200, 3000],
      scrolled: [0, 1000],
    })
    const startInView = control(at(0, 100, 200, 600))
    nest(pane.node, startInView)
    revealInBrowser(startInView)
    expect(pane.scrollBy).not.toHaveBeenCalled()
    const startBelow = control(at(0, 350, 200, 600))
    const startAbove = control(at(0, -400, 200, 600))
    pane.node.append(startBelow, startAbove)
    revealInBrowser(startBelow)
    revealInBrowser(startAbove)
    expect(pane.scrollBy.mock.calls.map(([to]) => to.top)).toEqual([
      350 - TOUR_CARD_GAP,
      -400 - TOUR_CARD_GAP,
    ])
  })

  it('never scrolls a box a user cannot scroll, as a carousel or a box cut short', () => {
    for (const overflow of ['hidden', 'clip']) {
      const carousel = box(at(0, 0, 200, 300), overflow, {
        content: [800, 300],
      })
      const slide = control(at(400, 0, 200, 300))
      nest(carousel.node, slide)
      revealInBrowser(slide)
      expect(carousel.scrollBy).not.toHaveBeenCalled()
    }
  })

  it('scrolls a box laid out right to left back from its right edge', () => {
    const shelf = box(at(0, 0, 300, 100), 'auto', {
      client: [300, 100],
      content: [1200, 100],
    })
    shelf.node.style.direction = 'rtl'
    const item = control(at(-300, 0, 100, 100))
    nest(shelf.node, item)
    revealInBrowser(item)
    expect(shelf.scrollBy.mock.calls[0]?.[0].left).toBe(-300 - TOUR_CARD_GAP)
  })

  it('scrolls the inner of two boxes first, then the outer by what is left', () => {
    const outer = box(at(0, 0, 400, 300), 'auto')
    const inner = box(at(0, 200, 400, 300), 'auto')
    const row = control(at(0, 800, 400, 40))
    nest(outer.node, inner.node, row)
    revealInBrowser(row)
    // The inner box brings the row to its foot, still below the outer's.
    const inside = 840 + TOUR_CARD_GAP - 500
    expect(inner.scrollBy.mock.calls[0]?.[0].top).toBe(inside)
    expect(outer.scrollBy.mock.calls[0]?.[0].top).toBe(
      840 - inside + TOUR_CARD_GAP - 300
    )
  })

  it('counts the control’s own scroll margin where larger than the gap, and the box’s scroll padding', () => {
    const list = box(at(0, 0, 200, 300), 'auto', { scrolled: [0, 500] })
    list.node.style.setProperty('scroll-padding-top', '10%')
    const row = control(at(0, 10, 200, 40), { scrollMarginTop: '47px' })
    nest(list.node, row)
    revealInBrowser(row)
    expect(list.scrollBy.mock.calls[0]?.[0].top).toBe(10 - 47 - 30)
    expect(row.style.getPropertyValue('scroll-margin-top')).toBe('47px')
    expect(row.style.getPropertyValue('scroll-margin-bottom')).toBe('')
  })

  it('scrolls at once for a user who has asked for less motion', () => {
    const asked = spyOn(window, 'matchMedia').mockImplementation(
      (query: string) => ({
        ...new EventTarget(),
        media: query,
        matches: query === '(prefers-reduced-motion: reduce)',
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      })
    )
    try {
      const list = box(at(0, 0, 200, 300), 'auto')
      const row = control(at(0, 400, 200, 40))
      nest(list.node, row)
      revealInBrowser(row)
      expect(list.scrollBy.mock.calls[0]?.[0].behavior).toBe('instant')
    } finally {
      asked.mockRestore()
    }
  })

  it('scrolls the window last, unless the control is drawn fixed or the page hides the window’s overflow', () => {
    const root = document.documentElement
    const page = document.scrollingElement ?? root
    const measures: [Element, string, number][] = [
      [root, 'clientWidth', 1000],
      [root, 'clientHeight', 800],
      [page, 'scrollWidth', 1000],
      [page, 'scrollHeight', 3000],
    ]
    for (const [node, name, value] of measures) {
      Object.defineProperty(node, name, { value, configurable: true })
    }
    const asked: unknown[] = []
    const scrolled = spyOn(window, 'scrollBy').mockImplementation(
      (...args: unknown[]) => {
        asked.push(args[0])
      }
    )
    try {
      const below = control(at(0, 1000, 200, 40))
      nest(below)
      revealInBrowser(below)
      expect(asked).toEqual([
        {
          left: 0,
          top: 1040 + TOUR_CARD_GAP - 800,
          behavior: 'smooth',
        },
      ])
      const fixed = control(at(0, 1000, 200, 40), { position: 'fixed' })
      nest(fixed)
      revealInBrowser(fixed)
      root.style.overflowY = 'hidden'
      revealInBrowser(below)
      expect(asked).toHaveLength(1)
    } finally {
      scrolled.mockRestore()
      root.style.overflowY = ''
      for (const [node, name] of measures) Reflect.deleteProperty(node, name)
    }
  })

  it('scrolls the box round a transformed, filtered or contained box that holds a control drawn fixed or absolute', () => {
    const holders: Partial<CSSStyleDeclaration>[] = [
      { transform: 'translateX(0px)' },
      { translate: '0px' },
      { perspective: '400px' },
      { filter: 'blur(1px)' },
      { contain: 'paint' },
      { willChange: 'transform' },
    ]
    for (const drawn of ['fixed', 'absolute']) {
      for (const style of holders) {
        const list = box(at(0, 0, 200, 300), 'auto')
        const sheet = control(at(0, 0, 200, 1000), style)
        const row = control(at(0, 400, 200, 40), { position: drawn })
        nest(list.node, sheet, row)
        revealInBrowser(row)
        expect([drawn, style, list.scrollBy.mock.calls.length]).toEqual([
          drawn,
          style,
          1,
        ])
      }
      const list = box(at(0, 0, 200, 300), 'auto')
      const plain = control(at(0, 0, 200, 1000), {
        transform: 'none',
        filter: 'none',
        contain: 'style',
        willChange: 'auto',
      })
      const row = control(at(0, 400, 200, 40), { position: drawn })
      nest(list.node, plain, row)
      revealInBrowser(row)
      expect(list.scrollBy).not.toHaveBeenCalled()
    }
  })

  it('scrolls the body where it scrolls inside a root that hides its overflow, and not the window', () => {
    const root = document.documentElement
    const page = document.scrollingElement ?? root
    const inWindow: [Element, string, number][] = [
      [root, 'clientWidth', 1000],
      [root, 'clientHeight', 800],
      [page, 'scrollWidth', 1000],
      [page, 'scrollHeight', 3000],
    ]
    for (const [node, name, value] of inWindow) {
      Object.defineProperty(node, name, { value, configurable: true })
    }
    const { body } = document
    const measures: [string, number][] = [
      ['clientLeft', 0],
      ['clientTop', 0],
      ['clientWidth', 1000],
      ['clientHeight', 800],
      ['scrollWidth', 1000],
      ['scrollHeight', 3000],
      ['scrollLeft', 0],
      ['scrollTop', 0],
    ]
    for (const [name, value] of measures) {
      Object.defineProperty(body, name, { value, configurable: true })
    }
    const bodyScrolled = mock((_to: Scrolled) => {})
    Object.defineProperty(body, 'scrollBy', {
      value: bodyScrolled,
      configurable: true,
    })
    const windowScrolled = spyOn(window, 'scrollBy').mockImplementation(
      () => {}
    )
    try {
      body.dataset.rect = at(0, 0, 1000, 800)
      body.style.overflowY = 'auto'
      const below = control(at(0, 1000, 200, 40))
      nest(below)
      revealInBrowser(below)
      expect(bodyScrolled).not.toHaveBeenCalled()
      expect(windowScrolled).toHaveBeenCalledTimes(1)
      root.style.overflowY = 'hidden'
      revealInBrowser(below)
      expect(bodyScrolled.mock.calls).toEqual([
        [{ left: 0, top: 1040 + TOUR_CARD_GAP - 800, behavior: 'smooth' }],
      ])
      expect(windowScrolled).toHaveBeenCalledTimes(1)
    } finally {
      windowScrolled.mockRestore()
      root.style.overflowY = ''
      body.style.overflowY = ''
      delete body.dataset.rect
      for (const [name] of measures) Reflect.deleteProperty(body, name)
      Reflect.deleteProperty(body, 'scrollBy')
      for (const [node, name] of inWindow) Reflect.deleteProperty(node, name)
    }
  })

  it('does nothing in a DOM that cannot scroll a box', () => {
    const list = document.createElement('div')
    list.style.overflowY = 'auto'
    Object.defineProperty(list, 'scrollBy', { value: undefined })
    const row = control(at(0, 400, 200, 40))
    nest(list, row)
    expect(() => revealInBrowser(row)).not.toThrow()
  })
})

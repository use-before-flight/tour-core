import { afterEach, describe, expect, it, mock } from 'bun:test'
import { revealInScrollViews } from '../../src/native/revealInScrollViews.js'
import { TOUR_CARD_GAP } from '../../src/index.js'
import type { TourRect } from '../../src/index.js'

// React Native's host elements answer the DOM's parentNode, rectangles and
// scroll measures; a ScrollView's adds its scrollTo. The suite's DOM stands
// in for them, each measure handed in.

afterEach(() => {
  document.body.replaceChildren()
})

const rectOf = (rect: TourRect) => () =>
  DOMRect.fromRect({
    x: rect.left,
    y: rect.top,
    width: rect.width,
    height: rect.height,
  })

type Scroll = {
  box: TourRect
  top?: number
  left?: number
  // The content's size.
  height?: number
  width?: number
}

const scrollView = (parent: Element, scroll: Scroll) => {
  const element = document.createElement('div')
  const scrollTo = mock(
    (_to: { x: number; y: number; animated: boolean }) => {}
  )
  Object.defineProperties(element, {
    getBoundingClientRect: { value: rectOf(scroll.box) },
    scrollTo: { value: scrollTo },
    scrollTop: { value: scroll.top ?? 0 },
    scrollLeft: { value: scroll.left ?? 0 },
    scrollHeight: { value: scroll.height ?? scroll.box.height },
    scrollWidth: { value: scroll.width ?? scroll.box.width },
    clientHeight: { value: scroll.box.height },
    clientWidth: { value: scroll.box.width },
  })
  parent.append(element)
  return { element, scrollTo }
}

const control = (parent: Element, rect: TourRect) => {
  // A plain view between the control and its scroll view, which the walk
  // passes by.
  const row = document.createElement('div')
  const element = document.createElement('div')
  element.getBoundingClientRect = rectOf(rect)
  row.append(element)
  parent.append(row)
  return element
}

const WINDOW: TourRect = { left: 0, top: 0, width: 500, height: 400 }

describe('revealing a control on iOS', () => {
  it('scrolls the nearest scroll view by as little as brings the control in, with the gap to spare', () => {
    const list = scrollView(document.body, {
      box: WINDOW,
      top: 100,
      height: 2000,
    })
    revealInScrollViews(
      control(list.element, { left: 10, top: 450, width: 100, height: 40 })
    )
    expect(list.scrollTo.mock.calls).toEqual([
      [{ x: 0, y: 100 + 490 - 400 + TOUR_CARD_GAP, animated: true }],
    ])
  })

  it('scrolls back to a control above the scroll view', () => {
    const list = scrollView(document.body, {
      box: WINDOW,
      top: 300,
      height: 2000,
    })
    revealInScrollViews(
      control(list.element, { left: 10, top: -50, width: 100, height: 40 })
    )
    expect(list.scrollTo.mock.calls).toEqual([
      [{ x: 0, y: 300 - 50 - TOUR_CARD_GAP, animated: true }],
    ])
  })

  it('scrolls across as well as down, and no further than the content goes', () => {
    const list = scrollView(document.body, {
      box: WINDOW,
      top: 1550,
      height: 2000,
      width: 900,
    })
    revealInScrollViews(
      control(list.element, { left: 600, top: 900, width: 100, height: 40 })
    )
    expect(list.scrollTo.mock.calls).toEqual([
      [{ x: 700 - 500 + TOUR_CARD_GAP, y: 1600, animated: true }],
    ])
  })

  it('scrolls the inner of two scroll views first, then the outer by what is left', () => {
    const page = scrollView(document.body, { box: WINDOW, height: 1200 })
    const pane = scrollView(page.element, {
      box: { left: 0, top: 300, width: 500, height: 200 },
      height: 1000,
    })
    const order: string[] = []
    pane.scrollTo.mockImplementation(() => {
      order.push('pane')
    })
    page.scrollTo.mockImplementation(() => {
      order.push('page')
    })
    revealInScrollViews(
      control(pane.element, { left: 10, top: 600, width: 100, height: 40 })
    )
    // The pane brings the control to 12 above its foot, at 500 - 12 - 40;
    // the page then brings that to 12 above the window's foot.
    const inPane = 640 - 500 + TOUR_CARD_GAP
    expect(pane.scrollTo.mock.calls).toEqual([
      [{ x: 0, y: inPane, animated: true }],
    ])
    const movedTo = 640 - inPane
    expect(page.scrollTo.mock.calls).toEqual([
      [{ x: 0, y: movedTo - 400 + TOUR_CARD_GAP, animated: true }],
    ])
    expect(order).toEqual(['pane', 'page'])
  })

  it('scrolls nothing for a control already inside every scroll view', () => {
    const page = scrollView(document.body, { box: WINDOW, height: 1200 })
    const pane = scrollView(page.element, {
      box: { left: 0, top: 100, width: 500, height: 200 },
      height: 1000,
    })
    revealInScrollViews(
      control(pane.element, { left: 10, top: 150, width: 100, height: 40 })
    )
    expect(pane.scrollTo).not.toHaveBeenCalled()
    expect(page.scrollTo).not.toHaveBeenCalled()
  })

  it('scrolls nothing for a control taller than its scroll view whose top is in view', () => {
    const page = scrollView(document.body, { box: WINDOW, height: 3000 })
    revealInScrollViews(
      control(page.element, { left: 0, top: 200, width: 300, height: 1236 })
    )
    expect(page.scrollTo).not.toHaveBeenCalled()
  })

  // A content inset, as under a large title, rests a list below 0.
  it('scrolls nothing for a control in view in a list resting under a large title', () => {
    const list = scrollView(document.body, {
      box: WINDOW,
      top: -143,
      height: 2000,
    })
    revealInScrollViews(
      control(list.element, { left: 10, top: 160, width: 100, height: 40 })
    )
    expect(list.scrollTo).not.toHaveBeenCalled()
  })

  it('scrolls a list resting under a large title down as any other, and no further up than it rests', () => {
    const list = scrollView(document.body, {
      box: WINDOW,
      top: -143,
      height: 2000,
    })
    revealInScrollViews(
      control(list.element, { left: 10, top: 450, width: 100, height: 40 })
    )
    revealInScrollViews(
      control(list.element, { left: 10, top: -200, width: 100, height: 40 })
    )
    expect(list.scrollTo.mock.calls.map(([to]) => to.y)).toEqual([
      -143 + 490 - 400 + TOUR_CARD_GAP,
    ])
  })

  it('passes by a view whose content fits it', () => {
    const page = scrollView(document.body, { box: WINDOW })
    revealInScrollViews(
      control(page.element, { left: 10, top: 450, width: 100, height: 40 })
    )
    expect(page.scrollTo).not.toHaveBeenCalled()
  })
})

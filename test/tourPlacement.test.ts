import { describe, expect, it } from 'bun:test'
import { placeTourCard, TOUR_CARD_GAP, TOUR_SCREEN_EDGE } from '../src/index.js'

const SCREEN = { width: 1000, height: 800 }
const CARD = { width: 300, height: 200 }

describe('where the card goes', () => {
  it('stands in the middle when it rings nothing', () => {
    expect(placeTourCard({ ring: null, card: CARD, screen: SCREEN })).toEqual({
      left: 350,
      top: 300,
    })
  })

  it('stands below the ring, centred on it, when it fits there', () => {
    const ring = { left: 400, top: 100, width: 200, height: 40 }
    expect(placeTourCard({ ring, card: CARD, screen: SCREEN })).toEqual({
      left: 350,
      top: 140 + TOUR_CARD_GAP,
    })
  })

  it('stands above a ring along the bottom of the screen', () => {
    const ring = { left: 400, top: 740, width: 200, height: 40 }
    expect(placeTourCard({ ring, card: CARD, screen: SCREEN })).toEqual({
      left: 350,
      top: 740 - TOUR_CARD_GAP - 200,
    })
  })

  it('keeps to the screen beside a ring at its edge', () => {
    const ring = { left: 0, top: 740, width: 40, height: 40 }
    expect(placeTourCard({ ring, card: CARD, screen: SCREEN }).left).toBe(
      TOUR_SCREEN_EDGE
    )
  })

  it('stands in the middle when it fits on no side', () => {
    const ring = { left: 0, top: 100, width: 1000, height: 600 }
    expect(placeTourCard({ ring, card: CARD, screen: SCREEN })).toEqual({
      left: 350,
      top: 300,
    })
  })

  it('stands beside a ring too tall for it to stand above or below, as an edge the height of the screen', () => {
    const edge = { left: 600, top: 0, width: 8, height: 800 }
    expect(placeTourCard({ ring: edge, card: CARD, screen: SCREEN })).toEqual({
      left: 600 - TOUR_CARD_GAP - 300,
      top: 300,
    })
    // With no room to its left, to its right.
    const wide = { width: 400, height: 200 }
    const nearLeft = { left: 350, top: 0, width: 8, height: 800 }
    expect(
      placeTourCard({ ring: nearLeft, card: wide, screen: SCREEN }).left
    ).toBe(358 + TOUR_CARD_GAP)
  })

  it('stands beside a tall ring the middle would leave clear, rather than far from it', () => {
    const panel = { left: 900, top: 0, width: 100, height: 800 }
    expect(placeTourCard({ ring: panel, card: CARD, screen: SCREEN })).toEqual({
      left: 900 - TOUR_CARD_GAP - 300,
      top: 300,
    })
  })

  it('stands beside a tall ring level with as much of it as the screen holds', () => {
    // Its middle level with the screen's top edge.
    const tall = { left: 600, top: -1000, width: 8, height: 2000 }
    expect(placeTourCard({ ring: tall, card: CARD, screen: SCREEN })).toEqual({
      left: 600 - TOUR_CARD_GAP - 300,
      top: TOUR_SCREEN_EDGE,
    })
  })

  it('stands in the middle when the ring lies past the screen', () => {
    const middle = { left: 350, top: 300 }
    const pastFoot = { left: 400, top: 4000, width: 200, height: 40 }
    expect(
      placeTourCard({ ring: pastFoot, card: CARD, screen: SCREEN })
    ).toEqual(middle)
    const pastTop = { left: 400, top: -2000, width: 200, height: 40 }
    expect(
      placeTourCard({ ring: pastTop, card: CARD, screen: SCREEN })
    ).toEqual(middle)
  })

  it('stands beside a rectangle to keep clear of, level with the ring', () => {
    const menu = { left: 700, top: 300, width: 250, height: 450 }
    const row = { left: 710, top: 500, width: 230, height: 40 }
    expect(
      placeTourCard({ ring: row, card: CARD, screen: SCREEN, keepClear: menu })
    ).toEqual({ left: 700 - TOUR_CARD_GAP - 300, top: 420 })
    const leftMenu = { left: 50, top: 300, width: 250, height: 450 }
    expect(
      placeTourCard({
        ring: row,
        card: CARD,
        screen: SCREEN,
        keepClear: leftMenu,
      }).left
    ).toBe(300 + TOUR_CARD_GAP)
  })
})

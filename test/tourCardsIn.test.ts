import { describe, expect, it, mock } from 'bun:test'
import { join, relative } from 'node:path'
import { tourCardsIn } from '../src/cards/index.js'
import { cardsSeen, tourCardFaults } from '../src/index.js'
import type { TourCardSpec } from '../src/index.js'

// Folders of *.tour.ts files, each loaded with this file's own `require`.
const folder = (name: string): string => join(import.meta.dir, 'cards', name)

const ids = (cards: readonly TourCardSpec[]): string[] =>
  cards.map((card) => card.id)

describe('every card a folder declares', () => {
  it('finds every card in every *.tour.ts under the folder, by path and then by name', () => {
    const cards = tourCardsIn(folder('sound'), require)
    expect(ids(cards)).toEqual(['search', 'welcome', 'help', 'zoom'])
    expect(tourCardFaults(cards)).toEqual([])
    expect(cardsSeen(cards)).toEqual({
      search: 1,
      welcome: 2,
      help: 1,
      zoom: 1,
    })
  })

  it("loads each file through the caller's own loader, by its path", () => {
    const load = mock(require)
    tourCardsIn(folder('sound'), load)
    expect(load.mock.calls).toEqual([
      [join(folder('sound'), 'a.tour.ts')],
      [join(folder('sound'), 'b', 'inner.tour.ts')],
      [join(folder('sound'), 'later.tour.ts')],
    ])
  })

  it('loads each file by its whole path where the folder is named from the working folder', () => {
    const load = mock(require)
    const cards = tourCardsIn(relative(process.cwd(), folder('sound')), load)
    expect(ids(cards)).toEqual(['search', 'welcome', 'help', 'zoom'])
    expect(load.mock.calls[0]).toEqual([join(folder('sound'), 'a.tour.ts')])
  })

  it('names the file and the export that is not a card', () => {
    expect(() => tourCardsIn(folder('stray'), require)).toThrow(
      `${join(folder('stray'), 'stray.tour.ts')} exports pauseLabel, which is not a tour card. A *.tour.ts holds cards and nothing else.`
    )
  })

  it('throws on finding no card, as under a folder named wrongly', () => {
    expect(() => tourCardsIn(folder('none'), require)).toThrow(
      `No *.tour.ts under ${folder('none')} declares a tour card.`
    )
  })

  it("passes over a CommonJS module's mark that it was turned from an ES module", () => {
    const card: TourCardSpec = {
      id: 'pause',
      revision: 1,
      title: 'Pause',
      body: 'Pause the drill at any time.',
    }
    expect(
      tourCardsIn(folder('stray'), () => ({ __esModule: true, card }))
    ).toEqual([card])
  })

  it('orders a CommonJS module’s exports by name, as an ES module’s are', () => {
    const card = (id: string): TourCardSpec => ({
      id,
      revision: 1,
      title: id,
      body: `About ${id}.`,
    })
    const written = { ZOOM_CARD: card('zoom'), HELP_CARD: card('help') }
    expect(ids(tourCardsIn(folder('stray'), () => written))).toEqual([
      'help',
      'zoom',
    ])
  })

  it('names a file that loads as no module', () => {
    expect(() => tourCardsIn(folder('stray'), () => null)).toThrow(
      `${join(folder('stray'), 'stray.tour.ts')} loads as no module of exports.`
    )
  })
})

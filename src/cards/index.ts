/// <reference types="node" />
import { readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { isTourCard } from '../tourSpec.js'
import type { TourCardSpec } from '../tourSpec.js'

const byName = ([a]: [string, unknown], [b]: [string, unknown]): number =>
  a < b ? -1 : a > b ? 1 : 0

// EVERY CARD AN APPLICATION DECLARES, for its tests and tools: every
// export of every *.tour.ts under a folder, by the file's path and then
// the export's name, so the order is the same whichever runner loads them.
// Nothing else can list them, since a card registers only while its
// control is drawn.
//
// Each file is loaded by the caller's `load`, its own `require`, so it is
// turned from TypeScript as the caller's runner turns the rest of its
// code; loaded tour-core's way, it might not load in that runner at all.
// Loaded on its own, outside the application's bundler, a *.tour.ts holds
// cards and nothing else, and imports only types and tour-core.
//
// It throws on any export that is not a card, naming the file and the
// export, and on finding no card, as under a folder named wrongly, where
// a test of every card would otherwise pass with none.
//
// For Node and Bun alone: it reads the file system, which no
// application's bundle can.
export const tourCardsIn = (
  folder: string,
  load: (file: string) => unknown
): TourCardSpec[] => {
  const root = resolve(folder)
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.tour.ts'))
    .sort()
  const cards = files.flatMap((file) => {
    const path = join(root, file)
    const loaded = load(path)
    if (typeof loaded !== 'object' || loaded === null) {
      throw new Error(`${path} loads as no module of exports.`)
    }
    return (
      Object.entries(loaded)
        // A module turned into CommonJS may mark itself as one turned
        // from an ES module, and the mark is no export of its source.
        .filter(([name]) => name !== '__esModule')
        .sort(byName)
        .map(([name, value]) => {
          if (!isTourCard(value)) {
            throw new Error(
              `${path} exports ${name}, which is not a tour card. A *.tour.ts holds cards and nothing else.`
            )
          }
          return value
        })
    )
  })
  if (cards.length === 0) {
    throw new Error(`No *.tour.ts under ${folder} declares a tour card.`)
  }
  return cards
}

import { describe, expect, it } from 'bun:test'
import { createTourRegistry } from '../src/index.js'
import type { TourCardSpec, TourItem } from '../src/index.js'

const SEARCH: TourCardSpec = {
  id: 'search',
  revision: 1,
  title: 'Search',
  body: 'Find anything by its name.',
}

const item = (): TourItem => ({
  card: SEARCH,
  element: document.createElement('div'),
  ring: 'element',
})

describe("the page's registry", () => {
  it('tells its listeners at once, on each change, and only of changes', () => {
    const registry = createTourRegistry()
    const heard: number[] = []
    const stop = registry.subscribe(() => {
      heard.push(registry.items().length)
    })
    const search = registry.register(item())
    const help = registry.register(item())
    expect(heard).toEqual([1, 2])
    search()
    search()
    help()
    expect(heard).toEqual([1, 2, 1, 0])
    stop()
    registry.register(item())
    expect(heard).toEqual([1, 2, 1, 0])
  })

  it('changes its version with every registration and unregistration', () => {
    const registry = createTourRegistry()
    const versions = [registry.version()]
    const unregister = registry.register(item())
    versions.push(registry.version())
    unregister()
    versions.push(registry.version())
    unregister()
    versions.push(registry.version())
    expect(versions).toEqual([0, 1, 2, 2])
  })

  it('tells every listener though one throws, and then throws its error', () => {
    const registry = createTourRegistry()
    const heard: string[] = []
    registry.subscribe(() => {
      heard.push('first')
      throw new Error('a look failed')
    })
    registry.subscribe(() => {
      heard.push('second')
    })
    expect(() => registry.register(item())).toThrow('a look failed')
    expect(heard).toEqual(['first', 'second'])
    expect(registry.items()).toHaveLength(1)
  })
})

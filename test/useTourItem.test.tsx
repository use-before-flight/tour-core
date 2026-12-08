import { describe, expect, it } from 'bun:test'
import { render } from '@testing-library/react'
import {
  createTourRegistry,
  ringRect,
  TourRegistryProvider,
  useTourItem,
} from '../src/index.js'
import type { TourCardSpec, TourRect, TourRegistry } from '../src/index.js'

const SEARCH: TourCardSpec = {
  id: 'search',
  revision: 1,
  title: 'Search',
  body: 'Find anything by its name.',
}

const Control = ({ ring }: { ring?: 'nothing' | (() => TourRect | null) }) => {
  const tourRef = useTourItem(SEARCH, ring)
  return <button ref={tourRef}>Search</button>
}

const drawn = (registry: TourRegistry | null, control: React.ReactNode) =>
  render(
    <TourRegistryProvider value={registry}>{control}</TourRegistryProvider>
  )

describe('a control declaring its card', () => {
  it('registers its card with its element while it is drawn, and no longer', () => {
    const registry = createTourRegistry()
    const { container, unmount } = drawn(registry, <Control />)
    const [item] = registry.items()
    expect(registry.items()).toHaveLength(1)
    expect(item?.card).toBe(SEARCH)
    expect(item?.element === container.querySelector('button')).toBe(true)
    expect(item?.ring).toBe('element')
    unmount()
    expect(registry.items()).toEqual([])
  })

  it('registers once however often it is drawn again', () => {
    const registry = createTourRegistry()
    const { rerender } = drawn(registry, <Control />)
    const version = registry.version()
    rerender(
      <TourRegistryProvider value={registry}>
        <Control />
      </TourRegistryProvider>
    )
    expect(registry.version()).toBe(version)
  })

  it('rings nothing, or what the latest function it was handed measures', () => {
    const registry = createTourRegistry()
    drawn(registry, <Control ring="nothing" />)
    expect(registry.items()[0]?.ring).toBe('nothing')

    const measuring = createTourRegistry()
    const first: TourRect = { left: 1, top: 2, width: 3, height: 4 }
    const second: TourRect = { left: 5, top: 6, width: 7, height: 8 }
    const { rerender } = drawn(measuring, <Control ring={() => first} />)
    const version = measuring.version()
    rerender(
      <TourRegistryProvider value={measuring}>
        <Control ring={() => second} />
      </TourRegistryProvider>
    )
    expect(measuring.version()).toBe(version)
    const [item] = measuring.items()
    expect(item === undefined ? null : ringRect(item)).toEqual(second)
  })

  it('registers and unregisters through a ref that hands it on and answers nothing', () => {
    const registry = createTourRegistry()
    const HandedOn = () => {
      const tourRef = useTourItem(SEARCH)
      return (
        <button
          ref={(element) => {
            tourRef(element)
          }}
        >
          Search
        </button>
      )
    }
    const { unmount } = drawn(registry, <HandedOn />)
    expect(registry.items()).toHaveLength(1)
    unmount()
    expect(registry.items()).toEqual([])
  })

  it('does nothing with no registry above it, as in a story', () => {
    const { container } = drawn(null, <Control />)
    expect(container.querySelector('button')).not.toBeNull()
  })
})

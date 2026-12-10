import { describe, expect, it } from 'bun:test'
import { render } from '@testing-library/react'
import { useCallback, useRef } from 'react'
import type { ReactNode } from 'react'
import {
  createTourRegistry,
  ringRect,
  TourRegistryProvider,
  useTourItem,
} from '../src/index.js'
import type {
  TourCardSpec,
  TourItemRing,
  TourRect,
  TourRegistry,
} from '../src/index.js'

const SEARCH: TourCardSpec = {
  id: 'search',
  revision: 1,
  title: 'Search',
  body: 'Find anything by its name.',
}

const HELP: TourCardSpec = { ...SEARCH, id: 'help' }

interface ControlProps {
  card?: TourCardSpec | null
  ring?: TourItemRing
}

const Control = ({ card = SEARCH, ring }: ControlProps) => (
  <button ref={useTourItem(card, ring)}>Search</button>
)

// A control whose ref is handed on by a function made once that answers a
// cleanup, calling in it what the tour's ref answered.
const Cleaned = () => {
  const own = useRef<HTMLButtonElement | null>(null)
  const tourRef = useTourItem(SEARCH)
  const ref = useCallback(
    (button: HTMLButtonElement | null) => {
      own.current = button
      const unregister = tourRef(button)
      return () => {
        own.current = null
        unregister?.()
      }
    },
    [tourRef]
  )
  return <button ref={ref}>Search</button>
}

// A control whose ref is handed on by a function made once that answers
// nothing, so React hands it null as the element goes.
const HandedOn = ({ card = SEARCH }: ControlProps) => {
  const tourRef = useTourItem(card)
  const ref = useCallback(
    (button: HTMLButtonElement | null) => {
      tourRef(button)
    },
    [tourRef]
  )
  return <button ref={ref}>Search</button>
}

const page = (registry: TourRegistry | null, control: ReactNode) => (
  <TourRegistryProvider value={registry}>{control}</TourRegistryProvider>
)

const registeredIds = (registry: TourRegistry) =>
  registry.items().map(({ card }) => card.id)

describe('a control declaring its card', () => {
  it('registers its card with its element while it is drawn, and no longer', () => {
    const registry = createTourRegistry()
    const { container, unmount } = render(page(registry, <Control />))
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
    const { rerender } = render(page(registry, <Control />))
    const version = registry.version()
    rerender(page(registry, <Control />))
    rerender(page(registry, <Control />))
    expect(registry.version()).toBe(version)
  })

  it('registers nothing for a null card, and changes what it registers as its card changes', () => {
    const registry = createTourRegistry()
    const { rerender } = render(page(registry, <Control card={null} />))
    expect(registry.items()).toEqual([])
    rerender(page(registry, <Control card={SEARCH} />))
    expect(registeredIds(registry)).toEqual(['search'])
    rerender(page(registry, <Control card={HELP} />))
    expect(registeredIds(registry)).toEqual(['help'])
    rerender(page(registry, <Control card={null} />))
    expect(registry.items()).toEqual([])
  })

  it('rings its element, nothing, or what the latest function it was handed measures', () => {
    const registry = createTourRegistry()
    render(page(registry, <Control />))
    expect(registry.items()[0]?.ring).toBe('element')

    const nothing = createTourRegistry()
    render(page(nothing, <Control ring="nothing" />))
    expect(nothing.items()[0]?.ring).toBe('nothing')

    const measuring = createTourRegistry()
    const first: TourRect = { left: 1, top: 2, width: 3, height: 4 }
    const second: TourRect = { left: 5, top: 6, width: 7, height: 8 }
    const { rerender } = render(page(measuring, <Control ring={() => first} />))
    const version = measuring.version()
    rerender(page(measuring, <Control ring={() => second} />))
    expect(measuring.version()).toBe(version)
    const [item] = measuring.items()
    expect(item === undefined ? null : ringRect(item)).toEqual(second)
  })

  it('registers once, and unregisters as it goes, through a function made once that answers a cleanup', () => {
    const registry = createTourRegistry()
    const { rerender, unmount } = render(page(registry, <Cleaned />))
    const version = registry.version()
    rerender(page(registry, <Cleaned />))
    expect(registeredIds(registry)).toEqual(['search'])
    expect(registry.version()).toBe(version)
    unmount()
    expect(registry.items()).toEqual([])
  })

  it('unregisters as it goes, and as its card changes, through a function that answers nothing', () => {
    const registry = createTourRegistry()
    const { rerender, unmount } = render(page(registry, <HandedOn />))
    expect(registeredIds(registry)).toEqual(['search'])
    rerender(page(registry, <HandedOn card={HELP} />))
    expect(registeredIds(registry)).toEqual(['help'])
    unmount()
    expect(registry.items()).toEqual([])
  })

  it('does nothing with no registry above it, as in a story', () => {
    const { container } = render(page(null, <Control />))
    expect(container.querySelector('button')).not.toBeNull()
  })
})

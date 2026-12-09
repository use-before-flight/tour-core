import { describe, expect, it } from 'bun:test'
import { render } from '@testing-library/react'
import {
  Activity,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  createTourRegistry,
  ringRect,
  TourRegistryProvider,
  useTourItem,
} from '../src/index.js'
import type {
  TourCardSpec,
  TourRect,
  TourRef,
  TourRegistry,
} from '../src/index.js'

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

// A control whose ref is handed on by a function written anew at each
// drawing, which answers nothing, so React hands it null as it draws again.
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

interface ChangingProps {
  card: TourCardSpec | null
}

interface MovingProps {
  on: string
}

// Once every microtask queued so far, and every one those queue, has run.
const settled = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0)
  })

const drawn = (registry: TourRegistry | null, control: React.ReactNode) =>
  render(
    <TourRegistryProvider value={registry}>{control}</TourRegistryProvider>
  )

describe('a control declaring its card', () => {
  it('registers its card with its element while it is drawn, and no longer', async () => {
    const registry = createTourRegistry()
    const { container, unmount } = drawn(registry, <Control />)
    const [item] = registry.items()
    expect(registry.items()).toHaveLength(1)
    expect(item?.card).toBe(SEARCH)
    expect(item?.element === container.querySelector('button')).toBe(true)
    expect(item?.ring).toBe('element')
    unmount()
    await Promise.resolve()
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

  it('registers and unregisters through a ref that hands it on and answers nothing', async () => {
    const registry = createTourRegistry()
    const { unmount } = drawn(registry, <HandedOn />)
    expect(registry.items()).toHaveLength(1)
    unmount()
    await Promise.resolve()
    expect(registry.items()).toEqual([])
  })

  it('changes nothing in the registry as it is drawn again, its ref handed on by a function written anew', async () => {
    const registry = createTourRegistry()
    let heard = 0
    registry.subscribe(() => {
      heard += 1
    })
    const { rerender } = drawn(registry, <HandedOn />)
    await settled()
    const version = registry.version()
    heard = 0
    for (let n = 0; n < 3; n += 1) {
      rerender(
        <TourRegistryProvider value={registry}>
          <HandedOn />
        </TourRegistryProvider>
      )
    }
    await settled()
    expect(registry.version()).toBe(version)
    expect(heard).toBe(0)
    expect(registry.items()).toHaveLength(1)
  })

  it('lets a page that draws again whenever the registry changes come to rest', () => {
    const registry = createTourRegistry()
    let drawings = 0
    const Page = () => {
      useSyncExternalStore(registry.subscribe, registry.version)
      drawings += 1
      return <HandedOn />
    }
    const { rerender } = drawn(registry, <Page />)
    rerender(
      <TourRegistryProvider value={registry}>
        <Page />
      </TourRegistryProvider>
    )
    expect(drawings).toBeLessThan(5)
  })

  it('keeps an element still on the page when handed null, and lets go once it has gone', async () => {
    const registry = createTourRegistry()
    let handedOn: TourRef | null = null
    const Captured = () => {
      const tourRef = useTourItem(SEARCH)
      handedOn = tourRef
      return <button ref={tourRef}>Search</button>
    }
    const { container, unmount } = drawn(registry, <Captured />)
    const button = container.querySelector('button')
    if (handedOn === null || button === null) throw new Error('not drawn')
    const tourRef: TourRef = handedOn
    const version = registry.version()
    tourRef(null)
    await Promise.resolve()
    expect(registry.items()).toHaveLength(1)
    tourRef(button)
    expect(registry.version()).toBe(version)
    unmount()
    await Promise.resolve()
    expect(registry.items()).toEqual([])
  })

  it('registers once, and unregisters as it goes, through a function that hands it on and answers a cleanup', async () => {
    const registry = createTourRegistry()
    const Cleaned = () => {
      const inputRef = useRef<HTMLButtonElement | null>(null)
      const tourRef = useTourItem(SEARCH)
      return (
        <button
          ref={(button) => {
            inputRef.current = button
            const unregister = tourRef(button)
            return () => {
              inputRef.current = null
              unregister?.()
            }
          }}
        >
          Search
        </button>
      )
    }
    const { rerender, unmount } = drawn(registry, <Cleaned />)
    const version = registry.version()
    for (let n = 0; n < 2; n += 1) {
      rerender(
        <TourRegistryProvider value={registry}>
          <Cleaned />
        </TourRegistryProvider>
      )
    }
    await Promise.resolve()
    expect(registry.items()).toHaveLength(1)
    expect(registry.version()).toBe(version)
    unmount()
    await Promise.resolve()
    expect(registry.items()).toEqual([])
  })

  it('unregisters a card made null, or swapped for another, while its control is drawn', async () => {
    const registry = createTourRegistry()
    const HELP: TourCardSpec = { ...SEARCH, id: 'help' }
    const Changing = ({ card }: ChangingProps) => {
      const tourRef = useTourItem(card)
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
    const page = (card: TourCardSpec | null) => (
      <TourRegistryProvider value={registry}>
        <Changing card={card} />
      </TourRegistryProvider>
    )
    const { rerender } = render(page(SEARCH))
    rerender(page(HELP))
    await Promise.resolve()
    expect(registry.items().map(({ card }) => card.id)).toEqual(['help'])
    rerender(page(null))
    await Promise.resolve()
    expect(registry.items()).toEqual([])
  })

  it('lets go of a control React hid and then removed, its ref handed on by a function that answers nothing', async () => {
    const registry = createTourRegistry()
    const page = (mode: 'visible' | 'hidden' | 'gone') => (
      <TourRegistryProvider value={registry}>
        {mode === 'gone' ? null : (
          <Activity mode={mode}>
            <HandedOn />
          </Activity>
        )}
      </TourRegistryProvider>
    )
    const { rerender } = render(page('visible'))
    rerender(page('hidden'))
    await Promise.resolve()
    expect(registry.items()).toHaveLength(1)
    rerender(page('gone'))
    await Promise.resolve()
    expect(registry.items()).toEqual([])
  })

  it('lets go of a card that rings nothing while React hides its control, its ref given directly, and registers it again as React shows it', async () => {
    const registry = createTourRegistry()
    const page = (mode: 'visible' | 'hidden') => (
      <TourRegistryProvider value={registry}>
        <Activity mode={mode}>
          <Control ring="nothing" />
        </Activity>
      </TourRegistryProvider>
    )
    const { rerender } = render(page('visible'))
    rerender(page('hidden'))
    await Promise.resolve()
    expect(registry.items()).toEqual([])
    rerender(page('visible'))
    expect(registry.items()).toHaveLength(1)
  })

  it('lets go of every element it was taken from, though the microtask of an earlier drawing never ran', async () => {
    const registry = createTourRegistry()
    const Moving = ({ on }: MovingProps) => {
      const tourRef = useTourItem(SEARCH)
      return ['first', 'second', 'third'].map((id) => (
        <div key={id} data-testid={id} ref={id === on ? tourRef : undefined} />
      ))
    }
    const page = (on: string) => (
      <TourRegistryProvider value={registry}>
        <Moving on={on} />
      </TourRegistryProvider>
    )
    const { rerender } = render(page('first'))
    // Held and dropped, as Jest's fake timers drop what they hold when
    // they are cleared.
    const queueMicrotask = globalThis.queueMicrotask
    globalThis.queueMicrotask = () => {}
    try {
      rerender(page('second'))
    } finally {
      globalThis.queueMicrotask = queueMicrotask
    }
    rerender(page('third'))
    await settled()
    const third = document.querySelector('[data-testid="third"]')
    expect(registry.items().map(({ element }) => element === third)).toEqual([
      true,
    ])
  })

  it('has its listeners told once the refs React took away in a second drawing of the same task have let go', async () => {
    const registry = createTourRegistry()
    const HELP: TourCardSpec = { ...SEARCH, id: 'help' }
    const told: string[][] = []
    registry.subscribe(() => {
      told.push(registry.items().map(({ card }) => card.id))
    })
    const Withdrawing = () => {
      const [withdrawn, setWithdrawn] = useState(false)
      useLayoutEffect(() => {
        setWithdrawn(true)
      }, [])
      const searchRef = useTourItem(SEARCH, 'nothing')
      const helpRef = useTourItem(HELP, 'nothing')
      return (
        <>
          <div ref={searchRef} />
          <div ref={withdrawn ? undefined : helpRef} />
        </>
      )
    }
    drawn(registry, <Withdrawing />)
    await settled()
    expect(told).toEqual([['search']])
  })

  it('does nothing with no registry above it, as in a story', () => {
    const { container } = drawn(null, <Control />)
    expect(container.querySelector('button')).not.toBeNull()
  })
})

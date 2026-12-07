import { describe, expect, it } from 'bun:test'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  clipSight,
  createTourRegistry,
  dueCards,
  readTourSeen,
  TourClipBox,
  TourRegistryProvider,
  useTourItem,
  windowSight,
} from '../src/index.js'
import type {
  TourCardSpec,
  TourElement,
  TourRect,
  TourRegistry,
} from '../src/index.js'

// Rectangles are handed to the elements once drawn, because the suite's
// DOM performs no layout.

const card = (id: string): TourCardSpec => ({
  id,
  revision: 1,
  title: id,
  body: `About ${id}.`,
})

const CARDS: Record<string, TourCardSpec> = {
  above: card('above'),
  first: card('first'),
  second: card('second'),
  menu: card('menu'),
  side: card('side'),
}

const SCREEN = { width: 1000, height: 800 }

// A list from 100 down to 600, and a box inside it from 500 down to the
// window's foot, so its lower part is cut off by the list.
const LIST: TourRect = { left: 0, top: 100, width: 400, height: 500 }
const INNER: TourRect = { left: 0, top: 500, width: 400, height: 300 }

const at = (top: number): TourRect => ({ left: 10, top, width: 30, height: 40 })

const Control = ({ id }: { id: string }) => (
  <div ref={useTourItem(CARDS[id] ?? null)} data-testid={id} />
)

const drawn = (registry: TourRegistry | null, page: ReactNode) =>
  render(<TourRegistryProvider value={registry}>{page}</TourRegistryProvider>)

const place = (testId: string, rect: TourRect) => {
  const el = document.querySelector(`[data-testid="${testId}"]`)
  if (el === null) throw new Error(`nothing drawn as ${testId}`)
  el.getBoundingClientRect = () =>
    DOMRect.fromRect({
      x: rect.left,
      y: rect.top,
      width: rect.width,
      height: rect.height,
    })
}

const due = (
  registry: TourRegistry,
  sight = clipSight(SCREEN, registry.clipBoxes())
): string[] =>
  dueCards(registry.items(), readTourSeen({}), sight).map((d) => d.card.id)

describe('a control inside the boxes the application names', () => {
  it('is out of sight where its box cuts it off, though inside the window', () => {
    const registry = createTourRegistry()
    drawn(
      registry,
      <TourClipBox>
        {(ref) => (
          <div ref={ref} data-testid="list">
            <Control id="first" />
            <Control id="second" />
          </div>
        )}
      </TourClipBox>
    )
    place('list', LIST)
    place('first', at(200))
    place('second', at(650))
    expect(due(registry)).toEqual(['first'])
    expect(due(registry, windowSight(SCREEN))).toEqual(['first', 'second'])
  })

  it('is cut off by every box that holds it', () => {
    const registry = createTourRegistry()
    drawn(
      registry,
      <TourClipBox>
        {(outer) => (
          <div ref={outer} data-testid="list">
            <TourClipBox>
              {(inner) => (
                <div ref={inner} data-testid="inner">
                  <Control id="above" />
                  <Control id="first" />
                  <Control id="second" />
                </div>
              )}
            </TourClipBox>
          </div>
        )}
      </TourClipBox>
    )
    place('list', LIST)
    place('inner', INNER)
    // Inside the list, above the inner box.
    place('above', at(450))
    place('first', at(520))
    // Inside the inner box, below the list.
    place('second', at(650))
    expect(due(registry)).toEqual(['first'])
  })

  it('is cut off by a box its own component draws', () => {
    const Settings = () => {
      const syncRef = useTourItem(CARDS.second ?? null)
      return (
        <TourClipBox>
          {(ref) => (
            <div ref={ref} data-testid="list">
              <div ref={syncRef} data-testid="second" />
            </div>
          )}
        </TourClipBox>
      )
    }
    const registry = createTourRegistry()
    drawn(registry, <Settings />)
    place('list', LIST)
    place('second', at(650))
    expect(due(registry)).toEqual([])
  })

  it('is not cut off by a box that does not hold it', () => {
    const registry = createTourRegistry()
    drawn(
      registry,
      <>
        <Control id="side" />
        <TourClipBox>
          {(ref) => <div ref={ref} data-testid="list" />}
        </TourClipBox>
      </>
    )
    place('list', LIST)
    place('side', at(650))
    expect(due(registry)).toEqual(['side'])
  })

  it('is not cut off when drawn through a portal outside the box', () => {
    const registry = createTourRegistry()
    drawn(
      registry,
      <TourClipBox>
        {(ref) => (
          <div ref={ref} data-testid="list">
            {createPortal(<Control id="menu" />, document.body)}
          </div>
        )}
      </TourClipBox>
    )
    place('list', LIST)
    place('menu', at(650))
    expect(due(registry)).toEqual(['menu'])
  })

  it('is not asked after by a box that encloses what is in sight of it', () => {
    const control: TourElement = {
      getBoundingClientRect: () => at(200),
      compareDocumentPosition: () => 0,
    }
    const box: TourElement = {
      getBoundingClientRect: () => LIST,
      compareDocumentPosition: () => {
        throw new Error('asked whether it holds the control')
      },
    }
    const registry = createTourRegistry()
    registry.register({
      card: card('first'),
      element: control,
      ring: 'element',
    })
    expect(due(registry, clipSight(SCREEN, [box]))).toEqual(['first'])
  })
})

describe('a clipping box', () => {
  it('is registered while it is drawn, and no longer', () => {
    const registry = createTourRegistry()
    const { container, unmount } = drawn(
      registry,
      <TourClipBox>{(ref) => <div ref={ref} />}</TourClipBox>
    )
    expect(registry.clipBoxes()).toHaveLength(1)
    expect(registry.clipBoxes()[0] === container.firstElementChild).toBe(true)
    unmount()
    expect(registry.clipBoxes()).toEqual([])
  })

  it('is registered and unregistered through a ref that hands it on', () => {
    const registry = createTourRegistry()
    const { unmount } = drawn(
      registry,
      <TourClipBox>
        {(ref) => (
          <div
            ref={(element) => {
              ref(element)
            }}
          />
        )}
      </TourClipBox>
    )
    expect(registry.clipBoxes()).toHaveLength(1)
    unmount()
    expect(registry.clipBoxes()).toEqual([])
  })

  it('stays registered once however often it is drawn again', () => {
    const registry = createTourRegistry()
    const page = () => (
      <TourRegistryProvider value={registry}>
        <TourClipBox>
          {(ref) => (
            <div ref={ref}>
              <Control id="first" />
            </div>
          )}
        </TourClipBox>
      </TourRegistryProvider>
    )
    const { rerender } = render(page())
    const version = registry.version()
    rerender(page())
    expect(registry.clipBoxes()).toHaveLength(1)
    expect(registry.version()).toBe(version)
  })

  it('stays a box while any of the boxes naming its element is drawn', () => {
    const registry = createTourRegistry()
    const element: TourElement = {
      getBoundingClientRect: () => LIST,
      compareDocumentPosition: () => 0,
    }
    const first = registry.registerClipBox(element)
    const second = registry.registerClipBox(element)
    expect(registry.clipBoxes()).toEqual([element])
    first()
    expect(registry.clipBoxes()).toEqual([element])
    second()
    expect(registry.clipBoxes()).toEqual([])
  })

  it('does nothing with no registry above it', () => {
    const { container } = drawn(
      null,
      <TourClipBox>{(ref) => <div ref={ref}>list</div>}</TourClipBox>
    )
    expect(container.textContent).toBe('list')
  })
})

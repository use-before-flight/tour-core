import { describe, expect, it } from 'bun:test'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  clipSight,
  createTourRegistry,
  dueCards,
  mergeTourRefs,
  readTourSeen,
  TourClipBox,
  TourLayer,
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

interface Props {
  id: string
}

const Control = ({ id }: Props) => (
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
  sight = clipSight(SCREEN, registry)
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
    expect(
      due(
        registry,
        clipSight(SCREEN, { clipBoxes: () => [box], layers: () => [] })
      )
    ).toEqual(['first'])
  })
})

describe('a control in a layer drawn over the page', () => {
  it('is not cut off by a box that holds the layer', () => {
    const registry = createTourRegistry()
    drawn(
      registry,
      <TourClipBox>
        {(ref) => (
          <div ref={ref} data-testid="list">
            <Control id="first" />
            <TourLayer covers={false}>
              {(layer) => (
                <div ref={layer}>
                  <Control id="menu" />
                </div>
              )}
            </TourLayer>
          </div>
        )}
      </TourClipBox>
    )
    place('list', LIST)
    place('first', at(200))
    place('menu', at(650))
    expect(due(registry)).toEqual(['first', 'menu'])
  })

  it('is cut off by a box inside the layer', () => {
    const registry = createTourRegistry()
    drawn(
      registry,
      <TourClipBox>
        {(outer) => (
          <div ref={outer} data-testid="list">
            <TourLayer covers={false}>
              {(layer) => (
                <div ref={layer}>
                  <TourClipBox>
                    {(inner) => (
                      <div ref={inner} data-testid="sheet">
                        <Control id="first" />
                        <Control id="second" />
                      </div>
                    )}
                  </TourClipBox>
                </div>
              )}
            </TourLayer>
          </div>
        )}
      </TourClipBox>
    )
    place('list', LIST)
    place('sheet', { left: 0, top: 600, width: 400, height: 150 })
    place('first', at(650))
    place('second', at(760))
    expect(due(registry)).toEqual(['first'])
  })

  it('hides every control outside a layer that covers the page, while it is drawn', () => {
    const registry = createTourRegistry()
    const page = (open: boolean) => (
      <TourRegistryProvider value={registry}>
        <Control id="side" />
        {open && (
          <TourLayer covers>
            {(layer) => (
              <div ref={layer}>
                <Control id="menu" />
              </div>
            )}
          </TourLayer>
        )}
      </TourRegistryProvider>
    )
    const { rerender } = render(page(true))
    place('side', at(200))
    place('menu', at(400))
    expect(due(registry)).toEqual(['menu'])
    rerender(page(false))
    expect(due(registry)).toEqual(['side'])
  })

  it('takes the last layer that covers, in page order, as the one on top', () => {
    const registry = createTourRegistry()
    drawn(
      registry,
      <>
        <TourLayer covers>
          {(layer) => (
            <div ref={layer}>
              <Control id="first" />
            </div>
          )}
        </TourLayer>
        <TourLayer covers>
          {(layer) => (
            <div ref={layer}>
              <Control id="second" />
            </div>
          )}
        </TourLayer>
      </>
    )
    place('first', at(200))
    place('second', at(400))
    expect(due(registry)).toEqual(['second'])
  })

  it('leaves the page in sight around a layer that does not cover it', () => {
    const registry = createTourRegistry()
    drawn(
      registry,
      <>
        <Control id="side" />
        <TourLayer covers={false}>
          {(layer) => (
            <div ref={layer}>
              <Control id="menu" />
            </div>
          )}
        </TourLayer>
      </>
    )
    place('side', at(200))
    place('menu', at(400))
    expect(due(registry)).toEqual(['side', 'menu'])
  })

  it('is registered while it is drawn, and no longer', () => {
    const registry = createTourRegistry()
    const { unmount } = drawn(
      registry,
      <TourLayer covers>{(layer) => <div ref={layer} />}</TourLayer>
    )
    expect(registry.layers()).toHaveLength(1)
    expect(registry.layers()[0]?.covers).toBe(true)
    unmount()
    expect(registry.layers()).toEqual([])
  })
})

// Gives a drawn element the client and offset sizes a browser lays out.
const layOut = (
  testId: string,
  sizes: {
    clientLeft: number
    clientTop: number
    clientWidth: number
    clientHeight: number
    offsetWidth: number
    offsetHeight: number
  }
) => {
  const el = document.querySelector(`[data-testid="${testId}"]`)
  if (el === null) throw new Error(`nothing drawn as ${testId}`)
  for (const [name, value] of Object.entries(sizes)) {
    Object.defineProperty(el, name, { value })
  }
}

describe('where a box cuts off its content', () => {
  const list = (registry: TourRegistry) =>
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

  it('is inside its border and short of its scrollbar', () => {
    const registry = createTourRegistry()
    list(registry)
    place('list', { left: 0, top: 100, width: 400, height: 400 })
    // A 1-point border, and a 17-point scrollbar along its foot, so it
    // cuts off what lies below 482.
    layOut('list', {
      clientLeft: 1,
      clientTop: 1,
      clientWidth: 398,
      clientHeight: 381,
      offsetWidth: 400,
      offsetHeight: 400,
    })
    place('first', { left: 10, top: 440, width: 30, height: 32 })
    place('second', { left: 10, top: 467, width: 30, height: 32 })
    expect(due(registry)).toEqual(['first'])
  })

  it('is where the box is drawn, when it is drawn scaled', () => {
    const registry = createTourRegistry()
    list(registry)
    // Laid out 400 by 250, drawn twice the size.
    place('list', { left: 0, top: 100, width: 800, height: 500 })
    layOut('list', {
      clientLeft: 0,
      clientTop: 0,
      clientWidth: 400,
      clientHeight: 250,
      offsetWidth: 400,
      offsetHeight: 250,
    })
    place('first', { left: 10, top: 520, width: 30, height: 40 })
    expect(due(registry)).toEqual(['first'])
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
    const register = registry.registerClipBox
    let registered = 0
    registry.registerClipBox = (element) => {
      registered += 1
      return register(element)
    }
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
    rerender(page())
    expect(registered).toBe(1)
    expect(registry.clipBoxes()).toHaveLength(1)
    expect(registry.version()).toBe(version)
  })

  it('stays a box on the element still drawn when its ref is on two', () => {
    const registry = createTourRegistry()
    const page = (tabs: readonly string[]) => (
      <TourRegistryProvider value={registry}>
        <TourClipBox>
          {(ref) =>
            tabs.map((tab) => <div key={tab} ref={ref} data-testid={tab} />)
          }
        </TourClipBox>
      </TourRegistryProvider>
    )
    const { rerender } = render(page(['a']))
    rerender(page(['a', 'b']))
    rerender(page(['b']))
    const b = document.querySelector('[data-testid="b"]')
    expect(registry.clipBoxes()).toHaveLength(1)
    expect(registry.clipBoxes()[0] === b).toBe(true)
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

describe('an element that is a clipping box and a control with a card', () => {
  const List = () => {
    const cardRef = useTourItem(CARDS.first ?? null)
    return (
      <TourClipBox>
        {(boxRef) => <div ref={mergeTourRefs(boxRef, cardRef)} />}
      </TourClipBox>
    )
  }

  it('is both while it is drawn, and neither once it has gone', () => {
    const registry = createTourRegistry()
    for (let n = 0; n < 3; n += 1) {
      const { unmount } = drawn(registry, <List />)
      expect(registry.clipBoxes()).toHaveLength(1)
      expect(registry.items()).toHaveLength(1)
      unmount()
    }
    expect(registry.clipBoxes()).toEqual([])
    expect(registry.items()).toEqual([])
  })

  it('is registered once however often it is drawn again', () => {
    const registry = createTourRegistry()
    const page = () => (
      <TourRegistryProvider value={registry}>
        <List />
      </TourRegistryProvider>
    )
    const { rerender } = render(page())
    const version = registry.version()
    rerender(page())
    expect(registry.version()).toBe(version)
  })

  it('lets go of both when handed on by a function that answers nothing', () => {
    const registry = createTourRegistry()
    const Wrapped = () => {
      const cardRef = useTourItem(CARDS.first ?? null)
      return (
        <TourClipBox>
          {(boxRef) => (
            <div
              ref={(element) => {
                mergeTourRefs(boxRef, cardRef)(element)
              }}
            />
          )}
        </TourClipBox>
      )
    }
    const { unmount } = drawn(registry, <Wrapped />)
    expect(registry.clipBoxes()).toHaveLength(1)
    expect(registry.items()).toHaveLength(1)
    unmount()
    expect(registry.clipBoxes()).toEqual([])
    expect(registry.items()).toEqual([])
  })
})

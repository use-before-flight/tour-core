import { describe, expect, it } from 'bun:test'
import { render } from '@testing-library/react'
import { Activity, useMemo } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  clipSight,
  createTourRegistry,
  dueCards,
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
  TourRef,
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

interface TabProps {
  id: string
  boxRef: TourRef
}

// A view that hands its ref on through a function of its own that answers
// nothing, made once for each view, as React Native's ScrollView does: so
// a ref on two is handed null as one goes, and never handed the other
// again.
const Tab = ({ id, boxRef }: TabProps) => {
  const forward = useMemo(
    () => (element: HTMLDivElement | null) => {
      boxRef(element)
    },
    [boxRef]
  )
  return <div ref={forward} data-testid={id} />
}

// Once every microtask queued so far, and every one those queue, has run.
const settled = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0)
  })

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

  it('is cut off by its box when it is a line lying against its right edge', () => {
    const registry = createTourRegistry()
    drawn(
      registry,
      <TourClipBox>
        {(ref) => (
          <div ref={ref} data-testid="list">
            <Control id="first" />
          </div>
        )}
      </TourClipBox>
    )
    place('list', LIST)
    place('first', { left: 400, top: 200, width: 0, height: 40 })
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
      isConnected: true,
    }
    const box: TourElement = {
      getBoundingClientRect: () => LIST,
      compareDocumentPosition: () => {
        throw new Error('asked whether it holds the control')
      },
      isConnected: true,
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
            <TourLayer>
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

  it('is not cut off by a box that holds it when it is the layer itself', () => {
    const Sheet = () => {
      const cardRef = useTourItem(CARDS.menu ?? null)
      return (
        <TourLayer>
          {(layer) => (
            <div
              ref={(element) => {
                layer(element)
                cardRef(element)
              }}
              data-testid="menu"
            />
          )}
        </TourLayer>
      )
    }
    const registry = createTourRegistry()
    drawn(
      registry,
      <TourClipBox>
        {(ref) => (
          <div ref={ref} data-testid="list">
            <Sheet />
          </div>
        )}
      </TourClipBox>
    )
    place('list', LIST)
    place('menu', at(650))
    expect(due(registry)).toEqual(['menu'])
  })

  it('is cut off by a box inside the layer', () => {
    const registry = createTourRegistry()
    drawn(
      registry,
      <TourClipBox>
        {(outer) => (
          <div ref={outer} data-testid="list">
            <TourLayer>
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

  it('leaves the page in sight around it', () => {
    const registry = createTourRegistry()
    drawn(
      registry,
      <>
        <Control id="side" />
        <TourLayer>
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

  it('is registered while it is drawn, and no longer', async () => {
    const registry = createTourRegistry()
    const { unmount } = drawn(
      registry,
      <TourLayer>{(layer) => <div ref={layer} />}</TourLayer>
    )
    expect(registry.layers()).toHaveLength(1)
    unmount()
    await Promise.resolve()
    expect(registry.layers()).toEqual([])
  })
})

describe('a clipping box', () => {
  it('is registered while it is drawn, and no longer', async () => {
    const registry = createTourRegistry()
    const { container, unmount } = drawn(
      registry,
      <TourClipBox>{(ref) => <div ref={ref} />}</TourClipBox>
    )
    expect(registry.clipBoxes()).toHaveLength(1)
    expect(registry.clipBoxes()[0] === container.firstElementChild).toBe(true)
    unmount()
    await Promise.resolve()
    expect(registry.clipBoxes()).toEqual([])
  })

  it('is registered and unregistered through a ref that hands it on', async () => {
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
    await Promise.resolve()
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

  it('stays a box on the element still drawn when its ref is on two', async () => {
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
    await Promise.resolve()
    const b = document.querySelector('[data-testid="b"]')
    expect(registry.clipBoxes()).toHaveLength(1)
    expect(registry.clipBoxes()[0] === b).toBe(true)
  })

  it('stays a box on the element still drawn when its ref is handed on to two by functions that answer nothing', async () => {
    const registry = createTourRegistry()
    const page = (tabs: readonly string[]) => (
      <TourRegistryProvider value={registry}>
        <TourClipBox>
          {(ref) => tabs.map((tab) => <Tab key={tab} id={tab} boxRef={ref} />)}
        </TourClipBox>
      </TourRegistryProvider>
    )
    const { rerender } = render(page(['a']))
    rerender(page(['a', 'b']))
    rerender(page(['b']))
    await Promise.resolve()
    const b = document.querySelector('[data-testid="b"]')
    expect(registry.clipBoxes()).toHaveLength(1)
    expect(registry.clipBoxes()[0] === b).toBe(true)
  })

  it('stays a box while any of the boxes naming its element is drawn', () => {
    const registry = createTourRegistry()
    const element: TourElement = {
      getBoundingClientRect: () => LIST,
      compareDocumentPosition: () => 0,
      isConnected: true,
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

describe('a box and a layer React hid and then removed', () => {
  it('are let go of, their refs handed on by functions that answer nothing', async () => {
    const registry = createTourRegistry()
    const page = (mode: 'visible' | 'hidden' | 'gone') => (
      <TourRegistryProvider value={registry}>
        {mode === 'gone' ? null : (
          <Activity mode={mode}>
            <TourClipBox>{(ref) => <Tab id="box" boxRef={ref} />}</TourClipBox>
            <TourLayer>{(ref) => <Tab id="layer" boxRef={ref} />}</TourLayer>
          </Activity>
        )}
      </TourRegistryProvider>
    )
    const { rerender } = render(page('visible'))
    rerender(page('hidden'))
    await Promise.resolve()
    expect(registry.clipBoxes()).toHaveLength(1)
    expect(registry.layers()).toHaveLength(1)
    rerender(page('gone'))
    await Promise.resolve()
    expect(registry.clipBoxes()).toEqual([])
    expect(registry.layers()).toEqual([])
  })
})

describe('an element that is a clipping box and a control with a card', () => {
  it('is both while it is drawn, and neither once it has gone, its refs handed on by a function', async () => {
    const List = () => {
      const cardRef = useTourItem(CARDS.first ?? null)
      return (
        <TourClipBox>
          {(boxRef) => (
            <div
              ref={(element) => {
                boxRef(element)
                cardRef(element)
              }}
            />
          )}
        </TourClipBox>
      )
    }
    const registry = createTourRegistry()
    const page = () => (
      <TourRegistryProvider value={registry}>
        <List />
      </TourRegistryProvider>
    )
    for (let n = 0; n < 3; n += 1) {
      const { rerender, unmount } = render(page())
      rerender(page())
      expect(registry.clipBoxes()).toHaveLength(1)
      expect(registry.items()).toHaveLength(1)
      unmount()
      await Promise.resolve()
    }
    expect(registry.clipBoxes()).toEqual([])
    expect(registry.items()).toEqual([])
  })
})

// A ref that gives its element a rectangle before handing it on, so the
// element has one as it registers; a new one at each drawing, answering
// nothing, so React hands it null and then the element again.
const placedAt =
  (rect: TourRect, ref: TourRef) => (element: HTMLDivElement | null) => {
    if (element !== null) {
      element.getBoundingClientRect = () =>
        DOMRect.fromRect({
          x: rect.left,
          y: rect.top,
          width: rect.width,
          height: rect.height,
        })
    }
    ref(element)
  }

interface SearchProps {
  text: string
}

const Search = ({ text }: SearchProps) => (
  <div
    ref={placedAt(at(200), useTourItem(CARDS.first ?? null))}
    data-text={text}
  />
)

const Row = () => (
  <div ref={placedAt(at(650), useTourItem(CARDS.second ?? null))} />
)

describe('a card registered on a clipping box, ringing what a function measures', () => {
  it('is cut off by the box', () => {
    let measured = at(650)
    const Drawing = () => {
      const cardRef = useTourItem(CARDS.first ?? null, () => measured)
      return (
        <TourClipBox>
          {(boxRef) => (
            <div
              data-testid="list"
              ref={(element) => {
                boxRef(element)
                cardRef(element)
              }}
            />
          )}
        </TourClipBox>
      )
    }
    const registry = createTourRegistry()
    drawn(registry, <Drawing />)
    place('list', LIST)
    expect(due(registry)).toEqual([])
    measured = at(200)
    expect(due(registry)).toEqual(['first'])
  })
})

describe('a look as the registry tells its listeners', () => {
  it('sees the box drawn with the controls inside it', async () => {
    const registry = createTourRegistry()
    const looks: string[][] = []
    registry.subscribe(() => looks.push(due(registry)))
    drawn(
      registry,
      <TourClipBox>
        {(ref) => (
          <div ref={placedAt(LIST, ref)}>
            <Row />
          </div>
        )}
      </TourClipBox>
    )
    await settled()
    expect(looks).toEqual([[]])
  })

  it('is not told when a control is drawn again, its ref handed it again', async () => {
    const registry = createTourRegistry()
    const looks: string[][] = []
    registry.subscribe(() => looks.push(due(registry)))
    const page = (text: string) => (
      <TourRegistryProvider value={registry}>
        <Search text={text} />
      </TourRegistryProvider>
    )
    const { rerender } = render(page('a'))
    await settled()
    rerender(page('ab'))
    await settled()
    expect(looks).toEqual([['first']])
  })
})

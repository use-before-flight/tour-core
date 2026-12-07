import { describe, expect, it } from 'bun:test'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import {
  clipSight,
  createTourRegistry,
  dueCards,
  readTourSeen,
  TourClipBox,
  TourRegistryProvider,
  TourUnclipped,
  useTourItem,
  windowSight,
} from '../src/index.js'
import type { TourCardSpec, TourRect, TourRegistry } from '../src/index.js'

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

const drawn = (registry: TourRegistry, page: ReactNode) =>
  render(<TourRegistryProvider value={registry}>{page}</TourRegistryProvider>)

const place = (container: HTMLElement, testId: string, rect: TourRect) => {
  const el = container.querySelector(`[data-testid="${testId}"]`)
  if (el === null) throw new Error(`nothing drawn as ${testId}`)
  el.getBoundingClientRect = () =>
    DOMRect.fromRect({
      x: rect.left,
      y: rect.top,
      width: rect.width,
      height: rect.height,
    })
}

const due = (registry: TourRegistry, sight = clipSight(SCREEN)): string[] =>
  dueCards(registry.items(), readTourSeen({}), sight).map((d) => d.card.id)

describe('a control inside the boxes the application names', () => {
  it('is out of sight where its box cuts it off, though inside the window', () => {
    const registry = createTourRegistry()
    const { container } = drawn(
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
    place(container, 'list', LIST)
    place(container, 'first', at(200))
    place(container, 'second', at(650))
    expect(due(registry)).toEqual(['first'])
    expect(due(registry, windowSight(SCREEN))).toEqual(['first', 'second'])
  })

  it('has its box measured once a look, however many controls it holds', () => {
    const registry = createTourRegistry()
    const { container } = drawn(
      registry,
      <TourClipBox>
        {(ref) => (
          <div ref={ref} data-testid="list">
            <Control id="first" />
            <Control id="second" />
            <Control id="above" />
          </div>
        )}
      </TourClipBox>
    )
    const list = container.querySelector('[data-testid="list"]')
    if (list === null) throw new Error('nothing drawn as list')
    let listTop = LIST.top
    let measures = 0
    list.getBoundingClientRect = () => {
      measures += 1
      return DOMRect.fromRect({
        x: LIST.left,
        y: listTop,
        width: LIST.width,
        height: LIST.height,
      })
    }
    place(container, 'first', at(200))
    place(container, 'second', at(300))
    place(container, 'above', at(400))
    expect(due(registry)).toEqual(['first', 'second', 'above'])
    expect(measures).toBe(1)

    // The list moves down, so the first two rows are above its top.
    listTop = 350
    expect(due(registry)).toEqual(['above'])
    expect(measures).toBe(2)
  })

  it('is cut off by every box round it', () => {
    const registry = createTourRegistry()
    const { container } = drawn(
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
    place(container, 'list', LIST)
    place(container, 'inner', INNER)
    // Inside the list, above the inner box.
    place(container, 'above', at(450))
    place(container, 'first', at(520))
    // Inside the inner box, below the list.
    place(container, 'second', at(650))
    expect(due(registry)).toEqual(['first'])
  })

  it('is measured against no box when drawn unclipped, as a portal is', () => {
    const registry = createTourRegistry()
    const { container } = drawn(
      registry,
      <TourClipBox>
        {(ref) => (
          <div ref={ref} data-testid="list">
            <TourUnclipped>
              <Control id="menu" />
            </TourUnclipped>
          </div>
        )}
      </TourClipBox>
    )
    place(container, 'list', LIST)
    place(container, 'menu', at(650))
    expect(due(registry)).toEqual(['menu'])
    expect(registry.items()[0]?.clip).toBeNull()
  })

  it('registers with its innermost box, which knows the box round it', () => {
    const registry = createTourRegistry()
    drawn(
      registry,
      <>
        <Control id="menu" />
        <TourClipBox>
          {(outer) => (
            <div ref={outer}>
              <Control id="first" />
              <TourClipBox>
                {(inner) => (
                  <div ref={inner}>
                    <Control id="second" />
                  </div>
                )}
              </TourClipBox>
            </div>
          )}
        </TourClipBox>
      </>
    )
    const clipOf = (id: string) =>
      registry.items().find((item) => item.card.id === id)?.clip
    expect(clipOf('menu')).toBeNull()
    expect(clipOf('first')?.outer).toBeNull()
    expect(clipOf('second')?.outer).toBe(clipOf('first') ?? null)
  })

  it('is cut off by nothing while its box has no element', () => {
    const registry = createTourRegistry()
    const { container } = drawn(
      registry,
      <TourClipBox>
        {() => (
          <div>
            <Control id="second" />
          </div>
        )}
      </TourClipBox>
    )
    place(container, 'second', at(650))
    expect(due(registry)).toEqual(['second'])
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
    expect(registry.version()).toBe(version)
  })
})

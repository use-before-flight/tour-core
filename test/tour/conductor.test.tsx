import { afterEach, describe, expect, it, jest, mock } from 'bun:test'
import { act, renderHook } from '@testing-library/react'
import {
  createTourRegistry,
  isNewcomer,
  readTourSeen,
} from '../../src/index.js'
import type {
  TourCardSpec,
  TourRegistry,
  TourSeen,
  TourShowing,
} from '../../src/index.js'
import { TOUR_FIRST_CARD_DELAY } from '../../src/index.js'
import { useTourConductor } from '../../src/tour/useTourConductor.js'
import { testFrames } from '../frames.js'

const frames = testFrames()

const card = (id: string, over: Partial<TourCardSpec> = {}): TourCardSpec => ({
  id,
  revision: 1,
  title: id,
  body: `About ${id}.`,
  ...over,
})

afterEach(() => {
  document.body.replaceChildren()
})

// A control of some size, drawn after those registered before it.
const control = (registry: TourRegistry, spec: TourCardSpec) => {
  const element = document.createElement('div')
  element.getBoundingClientRect = () =>
    DOMRect.fromRect({ x: 0, y: 0, width: 10, height: 10 })
  document.body.append(element)
  return registry.register({ card: spec, element, ring: 'element' })
}

interface Props {
  seen: TourSeen
}

const conducted = (registry: TourRegistry, seen: TourSeen = {}) => {
  const written: TourSeen[] = []
  const told: (string | null)[] = []
  const fail = mock((_error: unknown) => {})
  const hook = renderHook(
    ({ seen: record }: Props) =>
      useTourConductor({
        firstCardDelay: 0,
        registry,
        seen: record,
        onSeen: (entries) => {
          written.push(entries)
        },
        onShowing: (showing: TourShowing | null) => {
          told.push(showing === null ? null : showing.card.id)
        },
        fail,
      }),
    { initialProps: { seen: readTourSeen(seen) } }
  )
  const showing = () => {
    const now = hook.result.current.showing
    return now === null ? null : now.card.id
  }
  return { ...hook, written, told, fail, showing }
}

describe('the conductor', () => {
  it('looks as it mounts', () => {
    const registry = createTourRegistry()
    control(registry, card('a'))
    control(registry, card('b'))
    const { showing, told } = conducted(registry)
    expect(showing()).toBe('a')
    expect(told).toEqual(['a'])
  })

  it('looks on the frame after the registry changes, once for many registrations', () => {
    const registry = createTourRegistry()
    const { showing, told } = conducted(registry)
    control(registry, card('a'))
    control(registry, card('b'))
    control(registry, card('c'))
    expect(showing()).toBeNull()
    expect(frames.waiting()).toBe(1)
    frames.next()
    expect(showing()).toBe('a')
    expect(told).toEqual(['a'])
  })

  it('keeps a card whose control React takes away and hands back before the frame', () => {
    const registry = createTourRegistry()
    const unregister = control(registry, card('a'))
    control(registry, card('b'))
    const { showing, told } = conducted(registry)
    unregister()
    control(registry, card('a'))
    frames.next()
    expect(showing()).toBe('a')
    expect(told).toEqual(['a'])
  })

  it('decides at once at a close, and writes the card it marks', () => {
    const registry = createTourRegistry()
    for (const id of ['a', 'b', 'c']) control(registry, card(id))
    const { result, showing, written, told } = conducted(registry)
    act(() => result.current.close())
    expect(showing()).toBe('b')
    act(() => result.current.close())
    expect(showing()).toBe('c')
    expect(written).toEqual([{ a: 1 }, { b: 1 }])
    expect(told).toEqual(['a', 'b', 'c'])
  })

  it('withdraws a card the record marks seen, and shows the next', () => {
    const registry = createTourRegistry()
    for (const id of ['a', 'b', 'c']) control(registry, card(id))
    const { result, rerender, showing, written } = conducted(registry)
    act(() => result.current.close())
    rerender({ seen: readTourSeen({ a: 1, b: 1 }) })
    expect(showing()).toBe('c')
    expect(written).toEqual([{ a: 1 }])
  })

  it('counts what it marked before the application hands the record back', () => {
    const registry = createTourRegistry()
    control(registry, card('a'))
    control(registry, card('b'))
    const { result, showing } = conducted(registry)
    act(() => result.current.close())
    act(() => result.current.close())
    expect(showing()).toBeNull()
    control(registry, card('c'))
    frames.next()
    expect(showing()).toBe('c')
  })

  it('counts the card closed as seen in deciding what follows, so a card for newcomers alone does not follow it', () => {
    const registry = createTourRegistry()
    control(registry, card('a', { when: isNewcomer }))
    control(registry, card('b', { when: isNewcomer }))
    const { result, rerender, showing, written, told } = conducted(registry)
    act(() => result.current.close())
    expect(showing()).toBeNull()
    rerender({ seen: readTourSeen({ a: 1 }) })
    expect(written).toEqual([{ a: 1 }])
    expect(told).toEqual(['a', null])
  })

  it('tells the application what shows only as it changes, not at every look', () => {
    const registry = createTourRegistry()
    const { result, rerender, told } = conducted(registry)
    expect(told).toEqual([])
    control(registry, card('a'))
    frames.next()
    control(registry, card('b'))
    frames.next()
    rerender({ seen: readTourSeen({ z: 1 }) })
    act(() => result.current.look())
    act(() => result.current.close())
    act(() => result.current.close())
    expect(told).toEqual(['a', 'b', null])
  })

  it('tells the application nothing shows as it goes', () => {
    const registry = createTourRegistry()
    control(registry, card('a'))
    const { told, unmount } = conducted(registry)
    unmount()
    expect(told).toEqual(['a', null])
  })

  it('hands what a look throws to fail', () => {
    const registry = createTourRegistry()
    const { fail } = conducted(registry)
    control(
      registry,
      card('a', {
        when: () => {
          throw new Error('the record could not be read')
        },
      })
    )
    frames.next()
    expect(fail).toHaveBeenCalledTimes(1)
    expect(String(fail.mock.calls[0]?.[0])).toContain('could not be read')
  })
})

describe('the first card’s delay', () => {
  afterEach(() => {
    jest.useRealTimers()
  })

  // The conductor as `Tour` holds it, with the delay the application sets.
  const held = (registry: TourRegistry, firstCardDelay?: number) =>
    renderHook(() =>
      useTourConductor({
        registry,
        seen: {},
        onSeen: () => {},
        firstCardDelay,
        fail: () => {},
      })
    )

  it('shows no card until the delay has passed from its mounting, then the first due', () => {
    jest.useFakeTimers()
    const registry = createTourRegistry()
    control(registry, card('a'))
    const { result } = held(registry)
    control(registry, card('b'))
    frames.next()
    act(() => jest.advanceTimersByTime(TOUR_FIRST_CARD_DELAY - 1))
    expect(result.current.showing).toBeNull()
    act(() => jest.advanceTimersByTime(1))
    expect(result.current.showing?.card.id).toBe('a')
    expect(TOUR_FIRST_CARD_DELAY).toBe(500)
  })

  it('waits as long as the application asks, and not at all for 0', () => {
    jest.useFakeTimers()
    const registry = createTourRegistry()
    control(registry, card('a'))
    const later = held(registry, 50)
    act(() => jest.advanceTimersByTime(49))
    expect(later.result.current.showing).toBeNull()
    act(() => jest.advanceTimersByTime(1))
    expect(later.result.current.showing?.card.id).toBe('a')
    expect(held(registry, 0).result.current.showing?.card.id).toBe('a')
  })

  it('looks no more once it goes before the delay has passed', () => {
    jest.useFakeTimers()
    const registry = createTourRegistry()
    control(registry, card('a'))
    const onShowing = mock((_showing: TourShowing | null) => {})
    const { unmount } = renderHook(() =>
      useTourConductor({
        registry,
        seen: {},
        onSeen: () => {},
        onShowing,
        fail: () => {},
      })
    )
    unmount()
    act(() => jest.advanceTimersByTime(TOUR_FIRST_CARD_DELAY))
    expect(onShowing).not.toHaveBeenCalled()
  })
})

import { afterEach, describe, expect, it, mock } from 'bun:test'
import { act, renderHook } from '@testing-library/react'
import { createTourRegistry, readTourSeen } from '../../src/index.js'
import type {
  TourCardSpec,
  TourRegistry,
  TourSeen,
  TourShowing,
} from '../../src/index.js'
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
    return now === null ? null : `${now.card.id} ${now.passed + 1}/${now.count}`
  }
  return { ...hook, written, told, fail, showing }
}

describe('the conductor', () => {
  it('looks as it mounts', () => {
    const registry = createTourRegistry()
    control(registry, card('a'))
    control(registry, card('b'))
    const { showing, told } = conducted(registry)
    expect(showing()).toBe('a 1/2')
    expect(told).toEqual(['a'])
  })

  it('looks on the frame after the registry changes, once for many registrations', () => {
    const registry = createTourRegistry()
    const { showing, told } = conducted(registry)
    expect(told).toEqual([null])
    control(registry, card('a'))
    control(registry, card('b'))
    control(registry, card('c'))
    expect(showing()).toBeNull()
    expect(frames.waiting()).toBe(1)
    frames.next()
    expect(showing()).toBe('a 1/3')
    expect(told).toEqual([null, 'a'])
  })

  it('keeps a card whose control React takes away and hands back before the frame', () => {
    const registry = createTourRegistry()
    const unregister = control(registry, card('a'))
    control(registry, card('b'))
    const { showing, told } = conducted(registry)
    unregister()
    control(registry, card('a'))
    frames.next()
    expect(showing()).toBe('a 1/2')
    expect(told).toEqual(['a', 'a'])
  })

  it('decides at once at Got it and at Skip, and writes what they mark', () => {
    const registry = createTourRegistry()
    for (const id of ['a', 'b', 'c']) control(registry, card(id))
    const { result, showing, written, told } = conducted(registry)
    act(() => result.current.next())
    expect(showing()).toBe('b 2/3')
    act(() => result.current.skip())
    expect(showing()).toBeNull()
    expect(written).toEqual([{ a: 1 }, { b: 1, c: 1 }])
    expect(told).toEqual(['a', 'b', null])
  })

  it('withdraws a card the record marks seen, and shows the next with the progress kept', () => {
    const registry = createTourRegistry()
    for (const id of ['a', 'b', 'c']) control(registry, card(id))
    const { result, rerender, showing, written } = conducted(registry)
    act(() => result.current.next())
    rerender({ seen: readTourSeen({ a: 1, b: 1 }) })
    expect(showing()).toBe('c 2/2')
    expect(written).toEqual([{ a: 1 }])
  })

  it('counts what it marked before the application hands the record back', () => {
    const registry = createTourRegistry()
    control(registry, card('a'))
    control(registry, card('b'))
    const { result, showing } = conducted(registry)
    act(() => result.current.skip())
    control(registry, card('c'))
    frames.next()
    expect(showing()).toBe('c 1/1')
  })

  it('tells the application what shows after every look, Got it and Skip', () => {
    const registry = createTourRegistry()
    control(registry, card('a'))
    const { result, rerender, told } = conducted(registry)
    control(registry, card('b'))
    frames.next()
    rerender({ seen: readTourSeen({ z: 1 }) })
    act(() => result.current.look())
    act(() => result.current.next())
    expect(told).toEqual(['a', 'a', 'a', 'a', 'b'])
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

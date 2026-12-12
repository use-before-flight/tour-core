import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  mock,
  spyOn,
} from 'bun:test'
import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  readTourSeen,
  TOUR_CARD_GAP,
  TOUR_RING_GROWTH,
  Tour,
  useTourItem,
} from '../../src/dom/index.js'
import type {
  TourCardSpec,
  TourElement,
  TourProps,
  TourRect,
  TourSeen,
  TourShowing,
  TourStyles,
} from '../../src/dom/index.js'
import { testFrames } from '../frames.js'
import { at, scrollable, testLayout } from '../layout.js'

const frames = testFrames()
testLayout()

const card = (id: string, over: Partial<TourCardSpec> = {}): TourCardSpec => ({
  id,
  revision: 1,
  title: `The ${id}`,
  body: `About the ${id}.`,
  ...over,
})

const WELCOME = card('welcome')
const A = card('a')
const B = card('b')
const C = card('c')

const STYLES: TourStyles = {
  layer: 'layer',
  ring: 'ring',
  card: 'card',
  title: 'title',
  body: 'body',
  close: 'close',
}

interface ControlProps {
  spec: TourCardSpec
  rect?: string
}

const Control = ({ spec, rect = at(100, 100) }: ControlProps) => (
  <div data-rect={rect} data-control={spec.id} ref={useTourItem(spec)} />
)

interface PressableProps {
  spec: TourCardSpec
  onPress: () => void
}

const Pressable = ({ spec, onPress }: PressableProps) => (
  <button data-rect={at(100, 100)} ref={useTourItem(spec)} onClick={onPress}>
    Search
  </button>
)

interface PickerProps {
  spec: TourCardSpec
  open: boolean
  listDrawn?: boolean
  ring?: () => TourRect | null
}

// A picker along the foot of the window, whose list opens upward.
const Picker = ({ spec, open, listDrawn = true, ring }: PickerProps) => (
  <>
    <button
      type="button"
      data-rect={at(450, 770, 100, 30)}
      aria-expanded={open}
      aria-controls="modes"
      ref={useTourItem(spec, ring)}
    />
    {open && (
      <ul
        id="modes"
        data-rect={listDrawn ? at(450, 600, 100, 160) : undefined}
      />
    )}
  </>
)

let written: TourSeen[] = []
let told: (string | null)[] = []
let failures: unknown[] = []

beforeEach(() => {
  written = []
  told = []
  failures = []
})

interface HostProps {
  children?: ReactNode
  welcome?: TourProps['welcome']
  seen?: TourSeen
  keepClear?: TourProps['keepClear']
  labels?: TourProps['labels']
  container?: TourProps['container']
}

// An application's host: it keeps the record and hands it back.
const Host = ({
  children,
  welcome,
  seen = {},
  keepClear,
  labels,
  container,
}: HostProps) => {
  const [record, setRecord] = useState(() => readTourSeen(seen))
  return (
    <Tour
      firstCardDelay={0}
      welcome={welcome}
      seen={record}
      onSeen={(entries) => {
        written.push(entries)
        setRecord((was) => ({ ...was, ...entries }))
      }}
      onShowing={(showing: TourShowing | null) => {
        told.push(showing === null ? null : showing.card.id)
      }}
      onFailure={(error) => {
        failures.push(error)
      }}
      keepClear={keepClear}
      labels={labels}
      container={container}
      styles={STYLES}
    >
      {children}
    </Tour>
  )
}

const title = () => screen.queryByTestId('tour-card-title')?.textContent ?? null

const style = (testId: string) => screen.getByTestId(testId).style

describe('the tour, drawn with React DOM', () => {
  it('shows the first due card in page order, ringed', () => {
    render(
      <Host>
        <Control spec={A} rect={at(100, 100, 100, 40)} />
        <Control spec={B} />
      </Host>
    )
    expect(title()).toBe('The a')
    expect(screen.getByRole('dialog').textContent).toContain('About the a.')
    // The control grown by the ring's growth on every side.
    expect(style('tour-ring')).toMatchObject({
      left: '96px',
      top: '96px',
      width: '108px',
      height: '48px',
    })
    // Below the control, centred on it; the suite's card has no size.
    expect(style('tour-card')).toMatchObject({
      left: '150px',
      top: `${140 + TOUR_CARD_GAP}px`,
    })
  })

  it('shows the welcome first, in the middle of the window, ringing nothing', () => {
    render(
      <Host welcome={WELCOME}>
        <Control spec={A} />
      </Host>
    )
    expect(title()).toBe('The welcome')
    expect(screen.queryByTestId('tour-ring')).toBeNull()
    expect(style('tour-card')).toMatchObject({ left: '500px', top: '400px' })
  })

  it('marks the card at its close button and shows the next at once', () => {
    render(
      <Host welcome={WELCOME}>
        <Control spec={A} />
      </Host>
    )
    fireEvent.click(screen.getByTestId('tour-close'))
    expect(written).toEqual([{ welcome: 1 }])
    expect(title()).toBe('The a')
    fireEvent.click(screen.getByTestId('tour-close'))
    expect(written).toEqual([{ welcome: 1 }, { a: 1 }])
    expect(title()).toBeNull()
    expect(told.at(-1)).toBeNull()
  })

  it('marks only the card showing at its close, and not the next, though it is due', () => {
    render(
      <Host>
        <Control spec={A} />
        <Control spec={B} rect={at(100, 5000)} />
      </Host>
    )
    fireEvent.click(screen.getByTestId('tour-close'))
    expect(written).toEqual([{ a: 1 }])
    expect(told.at(-1)).toBe('b')
  })

  it('withdraws a card whose control goes, unmarked, and shows the next', () => {
    const page = (drawn: readonly TourCardSpec[]) => (
      <Host>
        {drawn.map((spec) => (
          <Control key={spec.id} spec={spec} />
        ))}
      </Host>
    )
    const { rerender } = render(page([A, B, C]))
    fireEvent.click(screen.getByTestId('tour-close'))
    expect(title()).toBe('The b')
    rerender(page([A, C]))
    frames.next()
    expect(title()).toBe('The c')
    expect(written).toEqual([{ a: 1 }])
  })

  it('shows a withdrawn card again once its control is drawn again', () => {
    const page = (drawn: boolean) => (
      <Host>{drawn && <Control spec={A} />}</Host>
    )
    const { rerender } = render(page(true))
    rerender(page(false))
    frames.next()
    expect(title()).toBeNull()
    rerender(page(true))
    frames.next()
    expect(title()).toBe('The a')
  })

  it('draws a card only while some of its control is in the window, and follows its control', () => {
    const page = (rect: string) => (
      <Host>
        <Control spec={A} rect={rect} />
      </Host>
    )
    // Its ring would reach into the window; the control does not.
    const { rerender } = render(page(at(100, 802)))
    expect(told).toEqual(['a'])
    expect(screen.queryByTestId('tour-card')).toBeNull()
    expect(screen.queryByTestId('tour-ring')).toBeNull()
    rerender(page(at(100, 798)))
    frames.next()
    expect(title()).toBe('The a')
    expect(style('tour-ring').top).toBe('794px')
    rerender(page(at(100, 300)))
    frames.next()
    expect(style('tour-ring').top).toBe('296px')
  })

  // A list whose top is at 131, and a control 16 high scrolled up under it.
  it('draws a card only while some of its control can be seen in the box that clips it, its ring whole', () => {
    const page = (top: number) => (
      <Host>
        <div data-rect={at(0, 131, 1000, 400)} style={{ overflowY: 'auto' }}>
          <Control spec={A} rect={at(100, top, 16, 16)} />
        </div>
      </Host>
    )
    const drawn = () =>
      ['tour-card', 'tour-ring'].map(
        (testId) => screen.queryByTestId(testId) !== null
      )
    const { rerender } = render(page(143))
    expect(drawn()).toEqual([true, true])
    rerender(page(120))
    frames.next()
    expect(drawn()).toEqual([true, true])
    expect([style('tour-ring').top, style('tour-ring').height]).toEqual([
      '116px',
      '24px',
    ])
    rerender(page(100))
    frames.next()
    expect(drawn()).toEqual([false, false])
    rerender(page(-10))
    frames.next()
    expect(drawn()).toEqual([false, false])
    rerender(page(143))
    frames.next()
    expect(title()).toBe('The a')
    expect(told).toEqual(['a'])
    expect(written).toEqual([])
  })

  it('leaves out a box round the control whose overflow is visible', () => {
    render(
      <Host>
        <div data-rect={at(0, 131, 1000, 400)}>
          <Control spec={A} rect={at(100, 100, 16, 16)} />
        </div>
      </Host>
    )
    expect(title()).toBe('The a')
  })

  it('leaves out a box the control escapes, drawn absolute or fixed', () => {
    const drawnWhen = (position: 'absolute' | 'fixed', held: boolean) => {
      const { unmount } = render(
        <Host>
          <div
            data-rect={at(0, 131, 1000, 400)}
            style={{
              overflow: 'hidden',
              position: held ? 'relative' : undefined,
            }}
          >
            <div style={{ position }}>
              <Control spec={A} rect={at(100, 100, 16, 16)} />
            </div>
          </div>
        </Host>
      )
      const drawn = title() !== null
      unmount()
      return drawn
    }
    expect(drawnWhen('absolute', false)).toBe(true)
    expect(drawnWhen('absolute', true)).toBe(false)
    expect(drawnWhen('fixed', true)).toBe(true)
  })

  it('finds the boxes again for a control drawn again as a new element', () => {
    const control = <Control spec={A} rect={at(100, 100, 16, 16)} />
    const page = (inList: boolean) => (
      <Host>
        {inList ? (
          <div data-rect={at(0, 131, 1000, 400)} style={{ overflowY: 'auto' }}>
            {control}
          </div>
        ) : (
          control
        )}
      </Host>
    )
    const { rerender } = render(page(true))
    expect(title()).toBeNull()
    rerender(page(false))
    frames.next()
    expect(title()).toBe('The a')
  })

  it('scrolls each card’s control into view once, as the card arrives, with the card’s gap to spare', () => {
    const asked: unknown[] = []
    const scrolled = spyOn(
      HTMLElement.prototype,
      'scrollBy'
    ).mockImplementation((...args: unknown[]) => {
      asked.push(args[0])
    })
    try {
      render(
        <Host welcome={WELCOME}>
          <div
            data-rect={at(0, 0, 1000, 300)}
            style={{ overflowY: 'auto' }}
            ref={scrollable(1000, 300, 3000)}
          >
            <Control spec={A} rect={at(100, 270)} />
            <Control spec={B} rect={at(100, 280)} />
          </div>
        </Host>
      )
      expect(asked).toEqual([])
      fireEvent.click(screen.getByTestId('tour-close'))
      frames.next()
      frames.next()
      expect(asked).toEqual([
        { left: 0, top: 310 + TOUR_CARD_GAP - 300, behavior: 'smooth' },
      ])
      fireEvent.click(screen.getByTestId('tour-close'))
      expect(asked).toHaveLength(2)
      expect(asked[1]).toMatchObject({ top: 320 + TOUR_CARD_GAP - 300 })
    } finally {
      scrolled.mockRestore()
    }
  })

  it('draws the ring and card where the control is in the frame it moves, before the browser paints', async () => {
    render(
      <Host>
        <Control spec={A} rect={at(100, 100)} />
      </Host>
    )
    const control = document.querySelector<HTMLElement>('[data-control="a"]')
    if (control === null) throw new Error('Not drawn.')
    control.dataset.rect = at(100, 300)
    const was: unknown = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', false)
    try {
      frames.nextAsBrowser()
      // The microtasks a browser runs after a frame's callbacks, before it
      // paints.
      await Promise.resolve()
      expect(style('tour-ring').top).toBe(`${300 - TOUR_RING_GROWTH}px`)
      expect(style('tour-card').top).toBe(`${340 + TOUR_CARD_GAP}px`)
    } finally {
      Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', was)
    }
  })

  it('cuts the ring and card at the layer’s edge, so they give the page nothing more to scroll', () => {
    render(
      <Host>
        <Control spec={A} rect={at(100, 780)} />
      </Host>
    )
    expect(style('tour-layer').overflow).toBe('hidden')
  })

  it('lets every press but the card’s pass by to the page', () => {
    const pressed = mock(() => {})
    render(
      <Host>
        <Pressable spec={A} onPress={pressed} />
      </Host>
    )
    expect(style('tour-layer').pointerEvents).toBe('none')
    expect(style('tour-ring').pointerEvents).toBe('none')
    expect(style('tour-card').pointerEvents).toBe('auto')
    fireEvent.click(screen.getByText('Search'))
    expect(pressed).toHaveBeenCalledTimes(1)
    expect(title()).toBe('The a')
  })

  it('stands the card beside a rectangle the application keeps clear, finding it from the element', () => {
    const keepClear = mock(
      (_ring: TourRect, _element: TourElement): TourRect => ({
        left: 400,
        top: 50,
        width: 200,
        height: 300,
      })
    )
    render(
      <Host keepClear={keepClear}>
        <Control spec={A} rect={at(450, 100)} />
      </Host>
    )
    expect(style('tour-card').left).toBe(`${400 - TOUR_CARD_GAP}px`)
    const control = document.querySelector('[data-control="a"]')
    expect(control).not.toBeNull()
    expect(keepClear.mock.calls[0]?.[1] === control).toBe(true)
  })

  it('stands the card clear of the list its control has open, as the list opens and shuts', () => {
    const page = (open: boolean) => (
      <Host>
        <Picker spec={A} open={open} />
      </Host>
    )
    const { rerender } = render(page(false))
    // The card, measured at no size, above the picker along the foot.
    expect(style('tour-card').top).toBe(`${770 - TOUR_CARD_GAP}px`)
    rerender(page(true))
    frames.next()
    expect(style('tour-card').top).toBe(`${600 - TOUR_CARD_GAP}px`)
    expect(style('tour-ring').top).toBe(`${770 - TOUR_RING_GROWTH}px`)
    rerender(page(false))
    frames.next()
    expect(style('tour-card').top).toBe(`${770 - TOUR_CARD_GAP}px`)
  })

  it('stands the card clear of no list that has no size yet, nor of one round a measured part', () => {
    const { unmount } = render(
      <Host>
        <Picker spec={A} open listDrawn={false} />
      </Host>
    )
    expect(style('tour-card').top).toBe(`${770 - TOUR_CARD_GAP}px`)
    unmount()
    render(
      <Host>
        <Picker
          spec={A}
          open
          ring={() => ({ left: 460, top: 775, width: 20, height: 20 })}
        />
      </Host>
    )
    expect(style('tour-card').top).toBe(`${775 - TOUR_CARD_GAP}px`)
  })

  it('draws first in the page’s body, or in an element the application names once it is given, and takes away what it added', () => {
    // What holds the layer, which is drawn into it.
    const holder = () => screen.getByTestId('tour-layer').parentElement
    const { unmount } = render(
      <Host>
        <Control spec={A} />
      </Host>
    )
    expect(document.body.firstElementChild).toBe(holder())
    expect(holder()?.style.display).toBe('contents')
    const added = holder()
    unmount()
    expect(added?.isConnected).toBe(false)

    const named = document.createElement('div')
    named.append(document.createElement('p'))
    document.body.append(named)
    const { rerender } = render(
      <Host container={null}>
        <Control spec={A} />
      </Host>
    )
    expect(screen.queryByTestId('tour-layer')).toBeNull()
    rerender(
      <Host container={named}>
        <Control spec={A} />
      </Host>
    )
    expect(named.firstElementChild).toBe(holder())
    expect(title()).toBe('The a')
    named.remove()
  })

  it('puts the close button before the page’s own controls, in the order the keyboard takes', () => {
    render(
      <Host>
        <Pressable spec={A} onPress={() => {}} />
      </Host>
    )
    const page = screen.getByText('Search')
    expect(
      screen.getByTestId('tour-close').compareDocumentPosition(page) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it('dresses each part with its class, and marks each with its test id', () => {
    render(
      <Host>
        <Control spec={A} />
      </Host>
    )
    const parts: Record<string, string> = {
      layer: 'tour-layer',
      ring: 'tour-ring',
      card: 'tour-card',
      title: 'tour-card-title',
      close: 'tour-close',
    }
    for (const [slot, testId] of Object.entries(parts)) {
      expect(screen.getByTestId(testId).className).toBe(
        STYLES[slot as keyof TourStyles] ?? ''
      )
    }
    const dialog = screen.getByRole('dialog')
    expect(dialog.querySelector(`.${STYLES.body}`)).not.toBeNull()
    const close = screen.getByTestId('tour-close')
    expect(close.textContent).toBe('×')
    expect(close.getAttribute('aria-label')).toBe('Close')
    expect(screen.getByRole('button', { name: 'Close' })).toBe(close)
    // On the title's line, at its end.
    expect(close.previousElementSibling).toBe(
      screen.getByTestId('tour-card-title')
    )
    expect(dialog.getAttribute('aria-labelledby')).toBe(
      screen.getByTestId('tour-card-title').id
    )
    expect(dialog.parentElement?.getAttribute('aria-live')).toBe('polite')
  })

  it('keeps the close button’s name where the application leaves it undefined', () => {
    render(
      <Host labels={{ close: undefined }}>
        <Control spec={A} />
      </Host>
    )
    expect(screen.getByTestId('tour-close').getAttribute('aria-label')).toBe(
      'Close'
    )
  })

  it("takes the close button's name from the application", () => {
    render(
      <Host labels={{ close: 'Schließen' }}>
        <Control spec={A} />
      </Host>
    )
    const close = screen.getByTestId('tour-close')
    expect(close.getAttribute('aria-label')).toBe('Schließen')
    expect(close.textContent).toBe('×')
  })

  it('shows nothing to a learner who has seen every card', () => {
    render(
      <Host welcome={WELCOME} seen={{ welcome: 1, a: 1 }}>
        <Control spec={A} />
      </Host>
    )
    frames.next()
    expect(screen.queryByTestId('tour-card')).toBeNull()
    expect(told).toEqual([])
  })
})

describe('focus', () => {
  const close = () => screen.getByTestId('tour-close')
  const layer = () => screen.getByTestId('tour-layer')
  const offAndOn = (rect: string) => (
    <Host>
      <input aria-label="Search" />
      <Control spec={A} rect={rect} />
    </Host>
  )
  const OFF = at(100, 802)
  const ON = at(100, 300)

  it('goes to the close button of a card that arrives while nothing has focus, once it can be seen, and to the next card’s as one closes', () => {
    const seen: string[] = []
    const record = (event: Event) => {
      if (event.target === close()) seen.push(style('tour-card').visibility)
    }
    document.addEventListener('focusin', record)
    render(
      <Host>
        <Control spec={A} />
        <Control spec={B} />
      </Host>
    )
    document.removeEventListener('focusin', record)
    expect(seen).toEqual([''])
    expect(document.activeElement).toBe(close())
    fireEvent.click(close())
    expect(title()).toBe('The b')
    expect(document.activeElement).toBe(close())
  })

  it('goes to the close button of a card first drawn once its control is in view', () => {
    const { rerender } = render(offAndOn(OFF))
    expect(screen.queryByTestId('tour-card')).toBeNull()
    rerender(offAndOn(ON))
    frames.next()
    expect(document.activeElement).toBe(close())
  })

  it('stays where it is in the page as a card arrives', () => {
    const { rerender } = render(offAndOn(OFF))
    const search = screen.getByRole('textbox', { name: 'Search' })
    search.focus()
    rerender(offAndOn(ON))
    frames.next()
    expect(title()).toBe('The a')
    expect(document.activeElement).toBe(search)
  })

  it('stays on nothing as a card it left goes, and as the card is drawn again with its control back in view', async () => {
    const { rerender } = render(offAndOn(ON))
    close().blur()
    await Promise.resolve()
    rerender(offAndOn(OFF))
    frames.next()
    expect(screen.queryByTestId('tour-card')).toBeNull()
    expect(document.activeElement).toBe(document.body)
    rerender(offAndOn(ON))
    frames.next()
    expect(title()).toBe('The a')
    expect(document.activeElement).toBe(document.body)
  })

  it('returns to the layer as a card closes with no card to follow', () => {
    render(
      <Host>
        <Control spec={A} />
      </Host>
    )
    fireEvent.click(close())
    expect(screen.queryByTestId('tour-card')).toBeNull()
    expect(document.activeElement).toBe(layer())
    expect(layer().tabIndex).toBe(-1)
    expect(layer().style.outlineStyle).toBe('none')
  })

  it('returns to the element in the page that had it as it moved into the card', () => {
    render(
      <Host>
        <button type="button">Before</button>
        <Control spec={A} />
        <Control spec={B} />
      </Host>
    )
    const before = screen.getByText('Before')
    before.focus()
    close().focus()
    fireEvent.click(close())
    expect(title()).toBe('The b')
    expect(document.activeElement).toBe(before)
  })

  it('returns to the layer where the element that had it has left the page', () => {
    const page = (before: boolean) => (
      <Host>
        {before && <button type="button">Before</button>}
        <Control spec={A} />
      </Host>
    )
    const { rerender } = render(page(true))
    screen.getByText('Before').focus()
    close().focus()
    rerender(page(false))
    fireEvent.click(close())
    expect(document.activeElement).toBe(layer())
  })

  it('returns as the card is withdrawn where the browser tells of focus lost as the card goes', () => {
    const page = (a: boolean) => (
      <Host>
        <button type="button">Before</button>
        {a && <Control spec={A} />}
      </Host>
    )
    const { rerender } = render(page(true))
    const before = screen.getByText('Before')
    before.focus()
    close().focus()
    const removeChild = Node.prototype.removeChild
    const removing = spyOn(Node.prototype, 'removeChild').mockImplementation(
      function <T extends Node>(this: Node, child: T): T {
        const focused = document.activeElement
        if (focused !== null && child.contains(focused)) {
          focused.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
        }
        removeChild.call(this, child)
        return child
      }
    )
    rerender(page(false))
    frames.next()
    removing.mockRestore()
    expect(screen.queryByTestId('tour-card')).toBeNull()
    expect(document.activeElement).toBe(before)
  })

  it('returns as the card is withdrawn, its control gone', () => {
    const page = (a: boolean) => (
      <Host>
        <button type="button">Before</button>
        {a && <Control spec={A} />}
      </Host>
    )
    const { rerender } = render(page(true))
    const before = screen.getByText('Before')
    before.focus()
    close().focus()
    rerender(page(false))
    frames.next()
    expect(screen.queryByTestId('tour-card')).toBeNull()
    expect(document.activeElement).toBe(before)
  })

  it('leaves focus that has moved back to the page where it is', () => {
    render(
      <Host>
        <button type="button">Before</button>
        <button type="button">Elsewhere</button>
        <Control spec={A} />
        <Control spec={B} />
      </Host>
    )
    screen.getByText('Before').focus()
    close().focus()
    const elsewhere = screen.getByText('Elsewhere')
    elsewhere.focus()
    fireEvent.click(close())
    expect(document.activeElement).toBe(elsewhere)
  })

  it('returns before the layer goes, as Tour does', () => {
    const page = (tour: boolean) => (
      <>
        <button type="button">Outside</button>
        {tour && (
          <Host>
            <Control spec={A} />
          </Host>
        )}
      </>
    )
    const { rerender } = render(page(true))
    const outside = screen.getByText('Outside')
    outside.focus()
    close().focus()
    rerender(page(false))
    expect(document.activeElement).toBe(outside)
  })
})

describe('a tour that fails', () => {
  const quiet = () => spyOn(console, 'error').mockImplementation(() => {})

  afterEach(() => {
    mock.restore()
  })

  it('draws nothing more after a look throws, and leaves the page drawn', () => {
    const throwing = card('a', {
      when: () => {
        throw new Error('the record could not be read')
      },
    })
    const page = (more: boolean) => (
      <Host>
        <p>The page</p>
        <Control spec={throwing} />
        {more && <Control spec={B} />}
      </Host>
    )
    const { rerender } = render(page(false))
    expect(failures).toHaveLength(1)
    expect(screen.queryByTestId('tour-layer')).toBeNull()
    rerender(page(true))
    frames.next()
    expect(screen.queryByTestId('tour-card')).toBeNull()
    expect(screen.getByText('The page')).not.toBeNull()
  })

  it('draws nothing more after drawing a card throws', () => {
    quiet()
    const unreadable: TourCardSpec = {
      id: 'a',
      revision: 1,
      get title(): string {
        throw new Error('the words could not be read')
      },
      body: 'About a.',
    }
    render(
      <Host>
        <p>The page</p>
        <Control spec={unreadable} />
      </Host>
    )
    expect(failures).toHaveLength(1)
    expect(String(failures[0])).toContain('could not be read')
    expect(screen.queryByTestId('tour-layer')).toBeNull()
    expect(screen.getByText('The page')).not.toBeNull()
    expect(told.at(-1)).toBeNull()
  })

  it('leaves the page drawn when the application’s own callbacks throw as the tour goes', () => {
    const reported: unknown[] = []
    const page = (tour: boolean) => (
      <>
        <p>The page</p>
        {tour && (
          <Tour
            firstCardDelay={0}
            seen={{}}
            onSeen={() => {}}
            onShowing={(showing) => {
              if (showing === null) throw new Error('the clock has gone')
            }}
            onFailure={(error) => {
              reported.push(error)
              throw new Error('the report could not be sent')
            }}
            styles={STYLES}
          >
            <Control spec={A} />
          </Tour>
        )}
      </>
    )
    const { rerender } = render(page(true))
    expect(title()).toBe('The a')
    expect(() => rerender(page(false))).not.toThrow()
    expect(String(reported[0])).toContain('the clock has gone')
    expect(screen.getByText('The page')).not.toBeNull()
  })
})

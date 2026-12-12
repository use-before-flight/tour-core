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
import { createElement, useState } from 'react'
import type { ReactNode, Ref } from 'react'
import type { TourCardSpec, TourSeen } from '../../src/index.js'
import { testFrames } from '../frames.js'
import { at, scrollable, testLayout } from '../layout.js'

// REACT NATIVE, STOOD IN FOR BY THE SUITE'S DOM: each view draws an
// element carrying its test id, its accessibility props and its style,
// flattened, as JSON in `data-style`. This proves what the renderer does,
// not how React Native draws it; the App's Jest and the iPad do that.

const flatten = (style: unknown): Record<string, unknown> =>
  Array.isArray(style)
    ? Object.assign({}, ...style.map(flatten))
    : typeof style === 'object' && style !== null
      ? { ...style }
      : {}

interface HostProps {
  testID?: string
  nativeID?: string
  style?: unknown
  children?: ReactNode
  ref?: Ref<HTMLElement>
}

// Each view's style as it was handed over, by test id, and every style made
// with StyleSheet.create, which react-native-web compiles into rules.
const handed = new Map<string, unknown>()
const created = new WeakSet<object>()

const host =
  (tag: 'div' | 'span') =>
  ({ testID, nativeID, style, children, ref, ...rest }: HostProps) => {
    if (testID !== undefined) handed.set(testID, style)
    return createElement(
      tag,
      {
        ...rest,
        ref,
        id: nativeID,
        'data-testid': testID,
        'data-style': JSON.stringify(flatten(style)),
      },
      children
    )
  }

type PressState = { pressed: boolean }

interface PressableProps {
  testID?: string
  role?: string
  'aria-label'?: string
  onPress?: () => void
  onHoverIn?: () => void
  onHoverOut?: () => void
  style?: unknown
  children?: ReactNode | ((state: PressState) => ReactNode)
  ref?: Ref<HTMLButtonElement>
}

const Pressable = ({
  ref,
  testID,
  role,
  'aria-label': label,
  onPress,
  onHoverIn,
  onHoverOut,
  style,
  children,
}: PressableProps) => {
  const [pressed, setPressed] = useState(false)
  const state = { pressed }
  return createElement(
    'button',
    {
      ref,
      role,
      'aria-label': label,
      'data-testid': testID,
      'data-style': JSON.stringify(
        flatten(typeof style === 'function' ? style(state) : style)
      ),
      onClick: onPress,
      onMouseEnter: onHoverIn,
      onMouseLeave: onHoverOut,
      onPointerDown: () => setPressed(true),
      onPointerUp: () => setPressed(false),
    },
    typeof children === 'function' ? children(state) : children
  )
}

const platform = { OS: 'ios' }
const announced = mock((_words: string) => {})

mock.module('react-native', () => ({
  View: host('div'),
  Text: host('span'),
  Pressable,
  StyleSheet: {
    absoluteFill: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
    },
    create: <T extends object>(styles: T) => {
      for (const style of Object.values(styles)) {
        if (typeof style === 'object' && style !== null) created.add(style)
      }
      return styles
    },
  },
  Platform: platform,
  AccessibilityInfo: { announceForAccessibility: announced },
}))

const { Tour, useTourItem, readTourSeen, TOUR_CARD_GAP } =
  await import('../../src/native/index.js')
type TourStyles = import('../../src/native/index.js').TourStyles

const frames = testFrames()
testLayout()

const card = (id: string): TourCardSpec => ({
  id,
  revision: 1,
  title: `The ${id}`,
  body: `About the ${id}.`,
})

const A = card('a')
const B = card('b')

const STYLES: TourStyles = {
  layer: { zIndex: 2 },
  ring: { borderWidth: 2 },
  card: { width: 320 },
  title: { fontSize: 18 },
  body: { fontSize: 14 },
  close: { backgroundColor: 'blue' },
  closeHovered: { backgroundColor: 'navy' },
  closePressed: { backgroundColor: 'black' },
  closeMark: { color: 'white' },
  closeMarkHovered: { color: 'yellow' },
  closeMarkPressed: { color: 'silver' },
}

interface ControlProps {
  spec: TourCardSpec
  rect?: string
}

const Control = ({ spec, rect = at(100, 100) }: ControlProps) => (
  <div data-rect={rect} data-control={spec.id} ref={useTourItem(spec)} />
)

interface PickerProps {
  spec: TourCardSpec
}

// A picker along the foot of the window, with its list open upward.
const Picker = ({ spec }: PickerProps) => (
  <>
    <button
      type="button"
      data-rect={at(450, 770, 100, 30)}
      aria-expanded
      aria-controls="modes"
      ref={useTourItem(spec)}
    />
    <ul id="modes" data-rect={at(450, 600, 100, 160)} />
  </>
)

let written: TourSeen[] = []

// React Native's views have no `scrollTo`: a ScrollView adds its own to its
// host element, and the tour knows a scroll view by it. Every element of
// the suite's DOM has one, so it is taken away while these tests run.
const scrollTo = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTo')

beforeEach(() => {
  written = []
  platform.OS = 'ios'
  announced.mockClear()
  Reflect.deleteProperty(Element.prototype, 'scrollTo')
})

afterEach(() => {
  if (scrollTo !== undefined) {
    Object.defineProperty(Element.prototype, 'scrollTo', scrollTo)
  }
})

interface HostProps {
  children?: ReactNode
}

const Host = ({ children }: HostProps) => {
  const [record, setRecord] = useState(() => readTourSeen({}))
  return (
    <Tour
      firstCardDelay={0}
      seen={record}
      onSeen={(entries) => {
        written.push(entries)
        setRecord((was) => ({ ...was, ...entries }))
      }}
      styles={STYLES}
    >
      {children}
    </Tour>
  )
}

const styleOf = (testId: string): Record<string, unknown> =>
  JSON.parse(screen.getByTestId(testId).dataset.style ?? '{}')

const title = () => screen.queryByTestId('tour-card-title')?.textContent ?? null

const drawn = () =>
  ['tour-card', 'tour-ring'].map(
    (testId) => screen.queryByTestId(testId) !== null
  )

type ScrollTo = { x: number; y: number; animated: boolean }

interface ScrollViewProps {
  rect: string
  scrollTo?: (to: ScrollTo) => void
  children: ReactNode
}

// A ScrollView's host element, as React Native makes it: it answers the
// DOM's scroll measures, and the ScrollView adds its own `scrollTo`.
const ScrollView = ({
  rect,
  scrollTo = () => {},
  children,
}: ScrollViewProps) => (
  <div
    data-rect={rect}
    ref={(element) => {
      if (element === null) return
      Object.defineProperties(element, {
        scrollTo: { value: scrollTo, configurable: true },
        scrollTop: { value: 0, configurable: true },
        scrollLeft: { value: 0, configurable: true },
        scrollHeight: { value: 2000, configurable: true },
        scrollWidth: { value: 1000, configurable: true },
        clientHeight: { value: 400, configurable: true },
        clientWidth: { value: 1000, configurable: true },
      })
    }}
  >
    {children}
  </div>
)

describe('the tour, drawn with React Native', () => {
  it('shows the first due card in page order, ringed, over the page', () => {
    render(
      <Host>
        <Control spec={A} rect={at(100, 100, 100, 40)} />
        <Control spec={B} />
      </Host>
    )
    expect(title()).toBe('The a')
    expect(styleOf('tour-layer')).toMatchObject({
      zIndex: 2,
      position: 'absolute',
      overflow: 'hidden',
      pointerEvents: 'box-none',
    })
    expect(styleOf('tour-ring')).toMatchObject({
      borderWidth: 2,
      left: 96,
      top: 96,
      width: 108,
      height: 48,
      pointerEvents: 'none',
    })
    expect(styleOf('tour-card')).toMatchObject({
      width: 320,
      position: 'absolute',
      left: 150,
      top: 152,
      opacity: 1,
    })
  })

  it('draws the layer before the page, raised over it unless the application raises it further', () => {
    const { unmount } = render(
      <Host>
        <Control spec={A} />
      </Host>
    )
    const control = document.querySelector('[data-control="a"]')
    expect(control).not.toBeNull()
    expect(
      control !== null &&
        screen.getByTestId('tour-layer').compareDocumentPosition(control) &
          Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    expect(styleOf('tour-layer')).toMatchObject({ zIndex: 2 })
    unmount()
    render(
      <Tour firstCardDelay={0} seen={{}} onSeen={() => {}} styles={{}}>
        <Control spec={A} />
      </Tour>
    )
    expect(styleOf('tour-layer')).toMatchObject({ zIndex: 1 })
  })

  // react-native-web lets presses pass by a view only from a style made with
  // StyleSheet.create; written straight onto the element, `box-none` is lost.
  it('lets presses pass by the layer and the ring in styles StyleSheet.create made', () => {
    render(
      <Host>
        <Control spec={A} />
      </Host>
    )
    const passing = (testId: string, value: string) =>
      [handed.get(testId)]
        .flat(Infinity)
        .some(
          (style) =>
            typeof style === 'object' &&
            style !== null &&
            created.has(style) &&
            'pointerEvents' in style &&
            style.pointerEvents === value
        )
    expect(passing('tour-layer', 'box-none')).toBe(true)
    expect(passing('tour-ring', 'none')).toBe(true)
  })

  it('marks only the card showing at its close button, and shows the next at once', () => {
    render(
      <Host>
        <Control spec={A} />
        <Control spec={B} />
        <Control spec={card('c')} rect={at(100, 5000)} />
      </Host>
    )
    fireEvent.click(screen.getByTestId('tour-close'))
    expect(title()).toBe('The b')
    fireEvent.click(screen.getByTestId('tour-close'))
    expect(written).toEqual([{ a: 1 }, { b: 1 }])
  })

  it('announces each card as it arrives, once', () => {
    render(
      <Host>
        <Control spec={A} />
        <Control spec={B} />
      </Host>
    )
    frames.next()
    frames.next()
    fireEvent.click(screen.getByTestId('tour-close'))
    frames.next()
    expect(announced.mock.calls).toEqual([
      ['The a. About the a.'],
      ['The b. About the b.'],
    ])
    expect(
      screen.getByTestId('tour-card').parentElement?.getAttribute('aria-live')
    ).toBe('polite')
  })

  it('dresses the close button and its mark at rest, under a mouse and pressed', () => {
    render(
      <Host>
        <Control spec={A} />
      </Host>
    )
    const button = screen.getByTestId('tour-close')
    const mark = () =>
      JSON.parse(button.firstElementChild?.getAttribute('data-style') ?? '{}')
    expect(styleOf('tour-close')).toEqual({ backgroundColor: 'blue' })
    expect(mark()).toEqual({ color: 'white' })
    fireEvent.mouseEnter(button)
    expect(styleOf('tour-close')).toEqual({ backgroundColor: 'navy' })
    expect(mark()).toEqual({ color: 'yellow' })
    fireEvent.pointerDown(button)
    expect(styleOf('tour-close')).toEqual({ backgroundColor: 'black' })
    expect(mark()).toEqual({ color: 'silver' })
    expect(button.textContent).toBe('×')
    expect(button.getAttribute('aria-label')).toBe('Close')
    // On the title's line, at its end.
    expect(button.previousElementSibling).toBe(
      screen.getByTestId('tour-card-title')
    )
    expect(
      JSON.parse(button.parentElement?.getAttribute('data-style') ?? '{}')
    ).toEqual({ flexDirection: 'row', alignItems: 'baseline' })
  })

  it('on iOS, scrolls the scroll view that holds a card’s control', () => {
    const scrollTo = mock((_to: ScrollTo) => {})
    render(
      <Host>
        <ScrollView rect={at(0, 0, 1000, 400)} scrollTo={scrollTo}>
          <Control spec={A} rect={at(100, 600)} />
        </ScrollView>
      </Host>
    )
    expect(scrollTo.mock.calls).toEqual([
      [{ x: 0, y: 640 - 400 + 12, animated: true }],
    ])
  })

  // A list whose top is at 131, and a control 16 high scrolled up under it.
  it('on iOS, draws a card only while some of its control can be seen in the scroll view that holds it, its ring whole', () => {
    const page = (top: number) => (
      <Host>
        <ScrollView rect={at(0, 131, 1000, 400)}>
          <Control spec={A} rect={at(100, top, 16, 16)} />
        </ScrollView>
      </Host>
    )
    const { rerender } = render(page(143))
    expect(drawn()).toEqual([true, true])
    rerender(page(120))
    frames.next()
    expect(drawn()).toEqual([true, true])
    expect(styleOf('tour-ring')).toMatchObject({ top: 116, height: 24 })
    rerender(page(100))
    frames.next()
    expect(drawn()).toEqual([false, false])
    rerender(page(-10))
    frames.next()
    expect(drawn()).toEqual([false, false])
    rerender(page(143))
    frames.next()
    expect(title()).toBe('The a')
    expect(written).toEqual([])
  })

  // React Native does not report a view's overflow, so on iOS only a scroll
  // view clips; on the web, react-native-web's elements report theirs.
  it('counts a plain view that clips on the web, and not on iOS', () => {
    const page = (
      <Host>
        <div data-rect={at(0, 131, 1000, 400)} style={{ overflow: 'hidden' }}>
          <Control spec={A} rect={at(100, 100, 16, 16)} />
        </div>
      </Host>
    )
    const { unmount } = render(page)
    expect(drawn()).toEqual([true, true])
    unmount()
    platform.OS = 'web'
    render(page)
    expect(drawn()).toEqual([false, false])
  })

  // React Native on iOS says nothing of where VoiceOver is; on the web
  // focus is react-native-web's elements' own.
  it('moves focus to a card arriving with nothing focused, and back to the page as it goes, on the web and not on iOS', () => {
    const page = (
      <Host>
        <button type="button">Before</button>
        <Control spec={A} />
        <Control spec={B} />
      </Host>
    )
    const closeWith = () => {
      const before = screen.getByText('Before')
      before.focus()
      screen.getByRole('button', { name: 'Close' }).focus()
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
      return before
    }
    const closeButton = () => screen.getByRole('button', { name: 'Close' })
    const { unmount } = render(page)
    expect(document.activeElement).toBe(document.body)
    expect(screen.getByTestId('tour-layer').tabIndex).toBe(-1)
    expect(styleOf('tour-layer')).toMatchObject({ outlineWidth: 0 })
    closeWith()
    expect(title()).toBe('The b')
    expect(document.activeElement).not.toBe(screen.getByText('Before'))
    unmount()
    platform.OS = 'web'
    render(page)
    expect(document.activeElement).toBe(closeButton())
    const before = closeWith()
    expect(title()).toBe('The b')
    expect(document.activeElement).toBe(before)
  })

  // React Native on iOS says nothing of what a control has open; on the
  // web, react-native-web hands the page its aria-expanded and
  // aria-controls.
  it('stands the card clear of the list its control has open on the web, and not on iOS', () => {
    const page = (
      <Host>
        <Picker spec={A} />
      </Host>
    )
    const { unmount } = render(page)
    expect(styleOf('tour-card')).toMatchObject({ top: 770 - TOUR_CARD_GAP })
    unmount()
    platform.OS = 'web'
    render(page)
    expect(styleOf('tour-card')).toMatchObject({ top: 600 - TOUR_CARD_GAP })
  })

  it('on the web, scrolls a card’s control into view in the browser’s way, with the card’s gap to spare', () => {
    platform.OS = 'web'
    const asked: unknown[] = []
    const scrolled = spyOn(
      HTMLElement.prototype,
      'scrollBy'
    ).mockImplementation((...args: unknown[]) => {
      asked.push(args[0])
    })
    try {
      render(
        <Host>
          <div
            data-rect={at(0, 0, 1000, 300)}
            style={{ overflowY: 'auto' }}
            ref={scrollable(1000, 300, 3000)}
          >
            <Control spec={A} rect={at(100, 270)} />
          </div>
        </Host>
      )
      expect(asked).toEqual([
        { left: 0, top: 310 + TOUR_CARD_GAP - 300, behavior: 'smooth' },
      ])
    } finally {
      scrolled.mockRestore()
    }
  })
})

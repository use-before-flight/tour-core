import {
  useCallback,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { clipsInBrowser } from '../tour/clipsInBrowser.js'
import { openedInBrowser } from '../tour/openedInBrowser.js'
import { revealInBrowser } from '../tour/revealInBrowser.js'
import { useTourFocus } from '../tour/useTourFocus.js'
import { TOUR_CLOSE_MARK } from '../tour/tourProps.js'
import type { TourBaseProps, TourPlatform } from '../tour/tourProps.js'
import {
  TourBoundary,
  tourLabels,
  useTourHost,
  useTourLayer,
} from '../tour/useTour.js'
import { useTourPlacement } from '../tour/useTourFrame.js'
import { TOUR_SCREEN_EDGE } from '../tourPlacement.js'
import type { TourRect, TourRegistry } from '../tourRegistry.js'
import { TourRegistryProvider } from '../useTourItem.js'

export * from '../index.js'
export type { TourBaseProps, TourLabels } from '../tour/tourProps.js'

// THE PARTS IT DRAWS, each dressed by the class name of the same name in
// `styles`, so a CSS module or a global stylesheet serves alike. The
// close button's hover, press and focus are its class's pseudo-classes.
export type TourSlot = 'layer' | 'ring' | 'card' | 'title' | 'body' | 'close'

export type TourStyles = { readonly [Slot in TourSlot]?: string }

export interface TourProps extends TourBaseProps {
  styles: TourStyles
  // WHERE THE CARD AND RING ARE DRAWN: first in the page's body, unless
  // the application names an element of its own, from which they inherit
  // what the page sets by its ancestors (a theme chosen by an attribute,
  // the type) and which the application can mark as it marks its own
  // content. Null draws nothing until it is given, as an element the
  // application keeps in state is null at its first drawing.
  container?: Element | null
}

// Over the whole window, whatever holds `Tour`, taking no press itself.
// A ring or card reaching past the window's edge is cut there, so it gives
// no box round the layer more to scroll. Focus returned to the layer draws
// no ring round the window.
const LAYER: CSSProperties = {
  position: 'fixed',
  inset: 0,
  overflow: 'hidden',
  outline: 'none',
  pointerEvents: 'none',
}

const box = (rect: TourRect): CSSProperties => ({
  position: 'absolute',
  boxSizing: 'border-box',
  left: rect.left,
  top: rect.top,
  width: rect.width,
  height: rect.height,
})

// The title, with the close button at its end on the line of its first
// words, however tall the application makes the button to be easy to
// press.
const HEADING: CSSProperties = { display: 'flex', alignItems: 'baseline' }
const TITLE: CSSProperties = { flex: '1 1 auto', minWidth: 0 }

interface LayerProps extends Omit<
  TourProps,
  'welcome' | 'onFailure' | 'container' | 'children'
> {
  registry: TourRegistry
  fail: (error: unknown) => void
}

// THE CARD AND ITS RING, fixed to the window, so no box that holds `Tour`
// clips them or stacks over them. Drawn before the page, they are raised
// over it only by the application's `layer` class. The card
// takes presses; every other press passes by to the page. It is announced
// politely as it arrives, from a live region already on the page, and
// takes focus as it arrives only while nothing has it.
const Layer = ({ styles, labels, registry, fail, ...rest }: LayerProps) => {
  const layerRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const platform = useMemo<TourPlatform>(
    () => ({
      measureLayer: () => layerRef.current?.getBoundingClientRect() ?? null,
      clipsOf: clipsInBrowser,
      openedBy: openedInBrowser,
      reveal: revealInBrowser,
      announce: () => {},
    }),
    []
  )
  const { display, close } = useTourLayer({
    ...rest,
    registry,
    fail,
    platform,
  })
  const measureCard = useCallback(() => {
    const card = cardRef.current
    return card === null
      ? null
      : { width: card.offsetWidth, height: card.offsetHeight }
  }, [])
  const placement = useTourPlacement(display, measureCard)
  const titleId = useId()
  const words = tourLabels(labels)
  const drawn = display?.onScreen === true ? display : null
  const closeRef = useRef<HTMLButtonElement>(null)
  useTourFocus({
    layerRef,
    closeRef,
    showing: display?.card.id ?? null,
    drawn: drawn?.card.id ?? null,
    placed: placement !== null,
    enabled: true,
  })

  return (
    <div
      ref={layerRef}
      tabIndex={-1}
      data-testid="tour-layer"
      className={styles.layer}
      style={LAYER}
    >
      {drawn?.ring && (
        <div
          aria-hidden
          data-testid="tour-ring"
          className={styles.ring}
          style={{ ...box(drawn.ring), pointerEvents: 'none' }}
        />
      )}
      <div aria-live="polite">
        {drawn !== null && (
          <div
            ref={cardRef}
            role="dialog"
            aria-labelledby={titleId}
            data-testid="tour-card"
            className={styles.card}
            style={{
              position: 'absolute',
              boxSizing: 'border-box',
              left: placement?.left ?? 0,
              top: placement?.top ?? 0,
              maxWidth: drawn.layer.width - 2 * TOUR_SCREEN_EDGE,
              pointerEvents: 'auto',
              visibility: placement === null ? 'hidden' : undefined,
            }}
          >
            <div style={HEADING}>
              <h2
                id={titleId}
                data-testid="tour-card-title"
                className={styles.title}
                style={TITLE}
              >
                {drawn.card.title}
              </h2>
              <button
                ref={closeRef}
                type="button"
                data-testid="tour-close"
                aria-label={words.close}
                className={styles.close}
                onClick={close}
              >
                {TOUR_CLOSE_MARK}
              </button>
            </div>
            <p className={styles.body}>{drawn.card.body}</p>
          </div>
        )}
      </div>
    </div>
  )
}

// The element the layer is drawn into, put first in the one it is to be
// drawn in, so the card's close button comes first in the order the
// keyboard takes: React draws a portal's content after whatever the
// element it is drawn into holds. It has no box of its own. Made once
// drawn, so nothing is asked of a document while the page is drawn on a
// server.
const useFirstIn = (container: Element | null | undefined): Element | null => {
  const [first, setFirst] = useState<Element | null>(null)
  useLayoutEffect(() => {
    const into = container === undefined ? document.body : container
    if (into === null) return
    const made = into.ownerDocument.createElement('div')
    made.style.display = 'contents'
    into.prepend(made)
    setFirst(made)
    return () => {
      made.remove()
      setFirst(null)
    }
  }, [container])
  return first
}

// THE TOUR, FOR REACT DOM: rendered once round the page, it gives the
// page its registry, registers the welcome on its own wrapper, which holds
// the page and so comes first in page order without a box of its own, and
// draws the card showing.
export const Tour = ({
  welcome,
  onFailure,
  container,
  children,
  ...rest
}: TourProps) => {
  const { registry, welcomeRef, failed, fail } = useTourHost(welcome, onFailure)
  const into = useFirstIn(container)
  return (
    <TourRegistryProvider value={registry}>
      <div ref={welcomeRef} style={{ display: 'contents' }}>
        {children}
      </div>
      {!failed &&
        into !== null &&
        createPortal(
          <TourBoundary onError={fail}>
            <Layer {...rest} registry={registry} fail={fail} />
          </TourBoundary>,
          into
        )}
    </TourRegistryProvider>
  )
}

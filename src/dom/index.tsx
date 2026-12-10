import { useCallback, useId, useMemo, useRef } from 'react'
import type { CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { clipsInBrowser } from '../tour/clipsInBrowser.js'
import { revealInBrowser } from '../tour/revealInBrowser.js'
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
// `styles`, so a CSS module or a global stylesheet serves alike. A
// button's hover, press and focus are its class's pseudo-classes.
export type TourSlot =
  | 'layer'
  | 'ring'
  | 'card'
  | 'title'
  | 'body'
  | 'progress'
  | 'progressBar'
  | 'buttons'
  | 'gotIt'
  | 'skip'

export type TourStyles = { readonly [Slot in TourSlot]?: string }

export interface TourProps extends TourBaseProps {
  styles: TourStyles
  // WHERE THE CARD AND RING ARE DRAWN: into the page's body, unless the
  // application names an element of its own, from which they inherit
  // what the page sets by its ancestors (a theme chosen by an attribute,
  // the type) and which the application can mark as it marks its own
  // content. Null draws nothing until it is given, as an element the
  // application keeps in state is null at its first drawing.
  container?: Element | null
}

// Over the whole window, whatever holds `Tour`, taking no press itself.
const LAYER: CSSProperties = {
  position: 'fixed',
  inset: 0,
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

interface LayerProps extends Omit<
  TourProps,
  'welcome' | 'onFailure' | 'container' | 'children'
> {
  registry: TourRegistry
  fail: (error: unknown) => void
}

// THE CARD AND ITS RING, drawn into the page's body, fixed to the window,
// so no box that holds `Tour` clips them or stacks over them. The card
// takes presses; every other press passes by to the page. It is announced
// politely as it arrives, from a live region already on the page, and
// focus never moves.
const Layer = ({ styles, labels, registry, fail, ...rest }: LayerProps) => {
  const layerRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const platform = useMemo<TourPlatform>(
    () => ({
      measureLayer: () => layerRef.current?.getBoundingClientRect() ?? null,
      clipsOf: clipsInBrowser,
      reveal: revealInBrowser,
      announce: () => {},
    }),
    []
  )
  const { display, next, skip } = useTourLayer({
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
  const percent = drawn === null ? 0 : Math.round(drawn.progress * 100)

  return (
    <div
      ref={layerRef}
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
            <div
              role="progressbar"
              aria-label={words.progress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className={styles.progress}
            >
              <div
                className={styles.progressBar}
                style={{ width: `${percent}%` }}
              />
            </div>
            <h2
              id={titleId}
              data-testid="tour-card-title"
              className={styles.title}
            >
              {drawn.card.title}
            </h2>
            <p className={styles.body}>{drawn.card.body}</p>
            {/* Skip first, so the eye ends on Got it. */}
            <div className={styles.buttons}>
              <button
                type="button"
                data-testid="tour-skip"
                className={styles.skip}
                onClick={skip}
              >
                {words.skip}
              </button>
              <button
                type="button"
                data-testid="tour-got-it"
                className={styles.gotIt}
                onClick={next}
              >
                {words.gotIt}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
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
  const into = container === undefined ? document.body : container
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

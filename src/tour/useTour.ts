import {
  Component,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { createTourRegistry } from '../tourRegistry.js'
import type { TourRegistry } from '../tourRegistry.js'
import { useRegistryItem } from '../useTourItem.js'
import { TOUR_LABELS } from './tourProps.js'
import type { TourBaseProps, TourLabels, TourPlatform } from './tourProps.js'
import { useTourConductor } from './useTourConductor.js'
import { useTourFrame } from './useTourFrame.js'

// WHAT `Tour` HOLDS FOR ITS LIFE: the page's registry, the welcome's ref
// for its wrapper, and whether the tour has failed. Once it has, the
// renderer draws the application alone: the layer goes, and with it the
// conductor and the frame loop.
export const useTourHost = (
  welcome: TourBaseProps['welcome'],
  onFailure: TourBaseProps['onFailure']
) => {
  const [registry] = useState(createTourRegistry)
  const welcomeRef = useRegistryItem(registry, welcome ?? null, 'nothing')
  const [failed, setFailed] = useState(false)
  const reported = useRef(false)
  const report = useRef(onFailure)
  useLayoutEffect(() => {
    report.current = onFailure
  })
  // What the application's own report throws is dropped: there is nowhere
  // left to report it, and thrown on it would take the page down for the
  // tour's sake.
  const fail = useCallback((error: unknown) => {
    if (reported.current) return
    reported.current = true
    setFailed(true)
    try {
      report.current?.(error)
    } catch {
      // Dropped, as above.
    }
  }, [])
  return { registry, welcomeRef, failed, fail }
}

export type TourLayerOptions = Omit<
  TourBaseProps,
  'welcome' | 'onFailure' | 'children' | 'labels'
> & {
  readonly registry: TourRegistry
  readonly fail: (error: unknown) => void
  readonly platform: TourPlatform
}

// WHAT THE LAYER DRAWS, and the ways on from it.
export const useTourLayer = ({
  registry,
  seen,
  onSeen,
  onShowing,
  firstCardDelay,
  keepClear,
  fail,
  platform,
}: TourLayerOptions) => {
  const { showing, look, close } = useTourConductor({
    registry,
    seen,
    onSeen,
    onShowing,
    firstCardDelay,
    fail,
  })
  const display = useTourFrame({
    registry,
    showing,
    look,
    keepClear,
    fail,
    platform,
  })
  return { display, close }
}

// A label given as undefined keeps its default, so the close button is
// never left without a name.
export const tourLabels = (labels: TourBaseProps['labels']): TourLabels => ({
  close: labels?.close ?? TOUR_LABELS.close,
})

interface BoundaryProps {
  onError: (error: unknown) => void
  children: ReactNode
}

// ROUND THE LAYER, so a throw while drawing a card fails the tour and
// leaves the application drawn.
export class TourBoundary extends Component<
  BoundaryProps,
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    this.props.onError(error)
  }

  render() {
    return this.state.failed ? null : this.props.children
  }
}

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { decideTour } from '../tourDecide.js'
import type { TourEvent, TourShowing } from '../tourDecide.js'
import { dueCards } from '../tourDue.js'
import { cardsSeen, isUnseen } from '../tourRecord.js'
import type { TourRegistry } from '../tourRegistry.js'
import { TOUR_FIRST_CARD_DELAY } from './tourProps.js'
import type { TourBaseProps } from './tourProps.js'

export type TourConductorOptions = Pick<
  TourBaseProps,
  'seen' | 'onSeen' | 'onShowing' | 'firstCardDelay'
> & {
  readonly registry: TourRegistry
  readonly fail: (error: unknown) => void
}

// THE CONDUCTOR: what shows, from the registry and the record. It holds
// every look until the first card's delay has passed from its mounting,
// and then looks; after that, on the frame after the registry changes, so a page's
// registrations count once and a ref React takes away and hands back in
// one commit is still there, and whenever the record changes, so a card
// marked seen elsewhere is withdrawn. The close button decides at once.
//
// What the close button marks counts at once, before the application
// hands the record back, so a look in between does not show the card
// again; it is forgotten once the record holds it.
//
// The application hears what shows only as it changes, so a page that
// looks often, as one whose refs register again at every drawing does,
// is not drawn again for nothing.
//
// Whatever throws, the application's own callbacks included, is handed
// to `fail`: a look runs on a frame, outside React, where no error
// boundary catches it, and the tour's going runs inside React's commit,
// where a throw would take the application's page down with it.
export const useTourConductor = (options: TourConductorOptions) => {
  const { registry, seen } = options
  const [showing, setShowing] = useState<TourShowing | null>(null)
  const shown = useRef<TourShowing | null>(null)
  const marked = useRef<Record<string, number>>({})
  const held = useRef(true)
  const latest = useRef(options)
  useLayoutEffect(() => {
    latest.current = options
  })

  const decide = useCallback(
    (event: TourEvent) => {
      if (held.current) return
      const { seen: record, onSeen, onShowing, fail } = latest.current
      try {
        // A card closed counts as seen for the cards that follow it, so
        // one due only while the record lacks it, as a newcomer's is,
        // does not show and then go once the record comes back.
        const closing =
          event === 'close' && shown.current !== null
            ? cardsSeen([shown.current.card])
            : {}
        const due = dueCards(registry.items(), {
          ...record,
          ...marked.current,
          ...closing,
        })
        const decision = decideTour(
          shown.current,
          due.map(({ card }) => card),
          event
        )
        if (decision.kind === 'stay') return
        shown.current = decision.kind === 'show' ? decision.showing : null
        setShowing(shown.current)
        if (decision.marks.length > 0) {
          const entries = cardsSeen(decision.marks)
          Object.assign(marked.current, entries)
          onSeen(entries)
        }
        onShowing?.(shown.current)
      } catch (error) {
        fail(error)
      }
    },
    [registry]
  )

  const look = useCallback(() => decide('look'), [decide])
  const close = useCallback(() => decide('close'), [decide])

  useEffect(() => {
    for (const [id, revision] of Object.entries(marked.current)) {
      if (!isUnseen({ id, revision }, seen)) delete marked.current[id]
    }
    look()
  }, [seen, look])

  useEffect(() => {
    const delay = latest.current.firstCardDelay ?? TOUR_FIRST_CARD_DELAY
    const release = () => {
      held.current = false
      look()
    }
    if (delay <= 0) {
      release()
      return
    }
    const timer = setTimeout(release, delay)
    return () => {
      clearTimeout(timer)
    }
  }, [look])

  useEffect(() => {
    let frame: number | null = null
    const stop = registry.subscribe(() => {
      frame ??= requestAnimationFrame(() => {
        frame = null
        look()
      })
    })
    return () => {
      stop()
      if (frame !== null) cancelAnimationFrame(frame)
    }
  }, [registry, look])

  // A host that follows what shows hears that nothing does as the tour
  // goes, whether it is unmounted or has failed.
  useEffect(
    () => () => {
      if (shown.current === null) return
      try {
        latest.current.onShowing?.(null)
      } catch (error) {
        latest.current.fail(error)
      }
    },
    []
  )

  return { showing, look, close }
}

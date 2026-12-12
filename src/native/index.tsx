import { useCallback, useId, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import type {
  HostInstance,
  StyleProp,
  TextStyle,
  ViewStyle,
} from 'react-native'
import { clipsInBrowser } from '../tour/clipsInBrowser.js'
import { openedInBrowser } from '../tour/openedInBrowser.js'
import { revealInBrowser } from '../tour/revealInBrowser.js'
import { useTourFocus } from '../tour/useTourFocus.js'
import { TOUR_CLOSE_MARK } from '../tour/tourProps.js'
import type { TourBaseProps, TourBox, TourPlatform } from '../tour/tourProps.js'
import {
  TourBoundary,
  tourLabels,
  useTourHost,
  useTourLayer,
} from '../tour/useTour.js'
import { useTourPlacement } from '../tour/useTourFrame.js'
import { TOUR_SCREEN_EDGE } from '../tourPlacement.js'
import type { TourElement, TourRect, TourRegistry } from '../tourRegistry.js'
import type { TourCardSpec } from '../tourSpec.js'
import { TourRegistryProvider } from '../useTourItem.js'
import {
  revealInScrollViews,
  scrollViewsHolding,
} from './revealInScrollViews.js'

export * from '../index.js'
export type { TourBaseProps, TourLabels } from '../tour/tourProps.js'

// THE PARTS IT DRAWS, each dressed by the style of the same name in
// `styles`. A view's style does not reach the words inside it, so the
// close button's mark has slots of its own; and the button and its mark
// take a style for while a mouse is over it and while it is pressed, laid
// over the one at rest, pressed last.
export type TourViewSlot =
  'layer' | 'ring' | 'card' | 'close' | 'closeHovered' | 'closePressed'

export type TourTextSlot =
  'title' | 'body' | 'closeMark' | 'closeMarkHovered' | 'closeMarkPressed'

export type TourStyles = {
  readonly [Slot in TourViewSlot]?: StyleProp<ViewStyle>
} & { readonly [Slot in TourTextSlot]?: StyleProp<TextStyle> }

export interface TourProps extends TourBaseProps {
  styles: TourStyles
}

// Made with StyleSheet.create, because react-native-web draws a view that
// lets presses pass by it to the page only from a style made so: `box-none`
// has no CSS of its own, and in a style written straight onto the element
// it is dropped, and the layer takes every press.
const FIXED = StyleSheet.create({
  fill: { flex: 1 },
  // Over the page, though drawn before it; laid under the application's
  // `layer` style, which may raise it further.
  raised: { zIndex: 1 },
  // Over the whole of `Tour`, taking no press itself. A ring or card
  // reaching past its edge is cut there, so on the web it gives no box
  // round `Tour` more to scroll; and focus returned to it draws no ring
  // round the window.
  layer: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
    outlineWidth: 0,
    pointerEvents: 'box-none',
  },
  ring: { pointerEvents: 'none' },
  // The title, with the close button at its end on the line of its first
  // words, however tall the application makes the button to be easy to
  // press.
  heading: { flexDirection: 'row', alignItems: 'baseline' },
  title: { flexGrow: 1, flexShrink: 1 },
})

const box = (rect: TourRect): ViewStyle => ({
  position: 'absolute',
  left: rect.left,
  top: rect.top,
  width: rect.width,
  height: rect.height,
})

// On the web, react-native-web draws a browser's elements, which scroll
// themselves into view and report every box's overflow; elsewhere the
// scroll views that hold the control are walked.
const reveal = (element: TourElement): void => {
  if (Platform.OS === 'web') revealInBrowser(element)
  else revealInScrollViews(element)
}

const clipsOf = (element: TourElement): readonly TourBox[] =>
  Platform.OS === 'web' ? clipsInBrowser(element) : scrollViewsHolding(element)

// On the web, react-native-web hands a view's `aria-expanded` and
// `aria-controls` to the browser's element; on iOS, React Native gives no
// way to read what a control has open.
const openedBy = (element: TourElement): readonly TourBox[] =>
  Platform.OS === 'web' ? openedInBrowser(element) : []

// iOS reads this; react-native-web's does nothing, and the card's live
// region is announced instead.
const announce = (card: TourCardSpec): void => {
  AccessibilityInfo.announceForAccessibility(`${card.title}. ${card.body}`)
}

interface CloseProps {
  name: string
  styles: TourStyles
  onPress: () => void
  ref: RefObject<HostInstance | null>
}

const CloseButton = ({ name, styles, onPress, ref }: CloseProps) => {
  const [hovered, setHovered] = useState(false)
  return (
    <Pressable
      ref={ref}
      role="button"
      aria-label={name}
      testID="tour-close"
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.close,
        hovered && styles.closeHovered,
        pressed && styles.closePressed,
      ]}
    >
      {({ pressed }) => (
        <Text
          style={[
            styles.closeMark,
            hovered && styles.closeMarkHovered,
            pressed && styles.closeMarkPressed,
          ]}
        >
          {TOUR_CLOSE_MARK}
        </Text>
      )}
    </Pressable>
  )
}

interface LayerProps extends Omit<
  TourProps,
  'welcome' | 'onFailure' | 'children'
> {
  registry: TourRegistry
  fail: (error: unknown) => void
}

// THE CARD AND ITS RING, over the page and under anything drawn in a
// window of its own, such as a Modal. The card takes presses; every other
// press passes by to the page. It is announced politely as it arrives,
// and on the web takes focus as it arrives only while nothing has it.
const Layer = ({ styles, labels, registry, fail, ...rest }: LayerProps) => {
  const layerRef = useRef<HostInstance>(null)
  const cardRef = useRef<HostInstance>(null)
  const platform = useMemo<TourPlatform>(
    () => ({
      measureLayer: () => layerRef.current?.getBoundingClientRect() ?? null,
      clipsOf,
      openedBy,
      reveal,
      announce,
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
    const card = cardRef.current?.getBoundingClientRect()
    return card === undefined
      ? null
      : { width: card.width, height: card.height }
  }, [])
  const placement = useTourPlacement(display, measureCard)
  const titleId = useId()
  const words = tourLabels(labels)
  const drawn = display?.onScreen === true ? display : null
  // React Native on iOS says nothing of where VoiceOver is, so focus is
  // moved on the web alone.
  const closeRef = useRef<HostInstance>(null)
  useTourFocus({
    layerRef,
    closeRef,
    showing: display?.card.id ?? null,
    drawn: drawn?.card.id ?? null,
    placed: placement !== null,
    enabled: Platform.OS === 'web',
  })

  return (
    <View
      ref={layerRef}
      tabIndex={-1}
      testID="tour-layer"
      style={[FIXED.raised, styles.layer, FIXED.layer]}
    >
      {drawn?.ring && (
        <View
          aria-hidden
          testID="tour-ring"
          style={[styles.ring, box(drawn.ring), FIXED.ring]}
        />
      )}
      <View aria-live="polite" style={FIXED.layer}>
        {drawn !== null && (
          <View
            ref={cardRef}
            role="dialog"
            aria-labelledby={titleId}
            testID="tour-card"
            style={[
              styles.card,
              {
                position: 'absolute',
                left: placement?.left ?? 0,
                top: placement?.top ?? 0,
                maxWidth: drawn.layer.width - 2 * TOUR_SCREEN_EDGE,
                opacity: placement === null ? 0 : 1,
              },
            ]}
          >
            <View style={FIXED.heading}>
              <Text
                nativeID={titleId}
                role="heading"
                testID="tour-card-title"
                style={[styles.title, FIXED.title]}
              >
                {drawn.card.title}
              </Text>
              <CloseButton
                ref={closeRef}
                name={words.close}
                styles={styles}
                onPress={close}
              />
            </View>
            <Text style={styles.body}>{drawn.card.body}</Text>
          </View>
        )}
      </View>
    </View>
  )
}

// THE TOUR, FOR REACT NATIVE AND REACT-NATIVE-WEB: rendered once round the
// page, it gives the page its registry, registers the welcome on its own
// wrapper, which holds the page and so comes first in page order, and
// draws the card showing as the wrapper's first child, raised over the
// page. Drawn first, on the web the card's close button comes first in
// the order the keyboard takes; on iOS, React Native mounts a positioned
// view in the order of its z-index, so the layer is mounted last there.
export const Tour = ({ welcome, onFailure, children, ...rest }: TourProps) => {
  const { registry, welcomeRef, failed, fail } = useTourHost(welcome, onFailure)
  return (
    <TourRegistryProvider value={registry}>
      <View ref={welcomeRef} style={FIXED.fill}>
        {!failed && (
          <TourBoundary onError={fail}>
            <Layer {...rest} registry={registry} fail={fail} />
          </TourBoundary>
        )}
        {children}
      </View>
    </TourRegistryProvider>
  )
}

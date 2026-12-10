import { useCallback, useId, useMemo, useRef, useState } from 'react'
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
import { revealInBrowser } from '../tour/revealInBrowser.js'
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
// `styles`. A view's style does not reach the words inside it, so each
// button's words have slots of their own; and each button and its words
// take a style for while a mouse is over it and while it is pressed, laid
// over the one at rest, pressed last.
export type TourViewSlot =
  | 'layer'
  | 'ring'
  | 'card'
  | 'progress'
  | 'progressBar'
  | 'buttons'
  | 'gotIt'
  | 'gotItHovered'
  | 'gotItPressed'
  | 'skip'
  | 'skipHovered'
  | 'skipPressed'

export type TourTextSlot =
  | 'title'
  | 'body'
  | 'gotItLabel'
  | 'gotItLabelHovered'
  | 'gotItLabelPressed'
  | 'skipLabel'
  | 'skipLabelHovered'
  | 'skipLabelPressed'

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
  // Over the whole of `Tour`, taking no press itself.
  layer: { ...StyleSheet.absoluteFill, pointerEvents: 'box-none' },
  ring: { pointerEvents: 'none' },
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

// iOS reads this; react-native-web's does nothing, and the card's live
// region is announced instead.
const announce = (card: TourCardSpec): void => {
  AccessibilityInfo.announceForAccessibility(`${card.title}. ${card.body}`)
}

type ButtonLook = {
  readonly rest: StyleProp<ViewStyle>
  readonly hovered: StyleProp<ViewStyle>
  readonly pressed: StyleProp<ViewStyle>
  readonly label: StyleProp<TextStyle>
  readonly labelHovered: StyleProp<TextStyle>
  readonly labelPressed: StyleProp<TextStyle>
}

interface ButtonProps {
  label: string
  look: ButtonLook
  onPress: () => void
  testID: string
}

const TourButton = ({ label, look, onPress, testID }: ButtonProps) => {
  const [hovered, setHovered] = useState(false)
  return (
    <Pressable
      role="button"
      testID={testID}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        look.rest,
        hovered && look.hovered,
        pressed && look.pressed,
      ]}
    >
      {({ pressed }) => (
        <Text
          style={[
            look.label,
            hovered && look.labelHovered,
            pressed && look.labelPressed,
          ]}
        >
          {label}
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
// press passes by to the page. It is announced politely as it arrives, and
// focus never moves.
const Layer = ({ styles, labels, registry, fail, ...rest }: LayerProps) => {
  const layerRef = useRef<HostInstance>(null)
  const cardRef = useRef<HostInstance>(null)
  const platform = useMemo<TourPlatform>(
    () => ({
      measureLayer: () => layerRef.current?.getBoundingClientRect() ?? null,
      clipsOf,
      reveal,
      announce,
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
    const card = cardRef.current?.getBoundingClientRect()
    return card === undefined
      ? null
      : { width: card.width, height: card.height }
  }, [])
  const placement = useTourPlacement(display, measureCard)
  const titleId = useId()
  const words = tourLabels(labels)
  const drawn = display?.onScreen === true ? display : null
  const percent = drawn === null ? 0 : Math.round(drawn.progress * 100)

  return (
    <View
      ref={layerRef}
      testID="tour-layer"
      style={[styles.layer, FIXED.layer]}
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
            <View
              role="progressbar"
              aria-label={words.progress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              style={styles.progress}
            >
              <View style={[styles.progressBar, { width: `${percent}%` }]} />
            </View>
            <Text
              nativeID={titleId}
              role="heading"
              testID="tour-card-title"
              style={styles.title}
            >
              {drawn.card.title}
            </Text>
            <Text style={styles.body}>{drawn.card.body}</Text>
            {/* Skip first, so the eye ends on Got it. */}
            <View style={styles.buttons}>
              <TourButton
                label={words.skip}
                testID="tour-skip"
                onPress={skip}
                look={{
                  rest: styles.skip,
                  hovered: styles.skipHovered,
                  pressed: styles.skipPressed,
                  label: styles.skipLabel,
                  labelHovered: styles.skipLabelHovered,
                  labelPressed: styles.skipLabelPressed,
                }}
              />
              <TourButton
                label={words.gotIt}
                testID="tour-got-it"
                onPress={next}
                look={{
                  rest: styles.gotIt,
                  hovered: styles.gotItHovered,
                  pressed: styles.gotItPressed,
                  label: styles.gotItLabel,
                  labelHovered: styles.gotItLabelHovered,
                  labelPressed: styles.gotItLabelPressed,
                }}
              />
            </View>
          </View>
        )}
      </View>
    </View>
  )
}

// THE TOUR, FOR REACT NATIVE AND REACT-NATIVE-WEB: rendered once round the
// page, it gives the page its registry, registers the welcome on its own
// wrapper, which holds the page and so comes first in page order, and
// draws the card showing as the wrapper's last child, over the page.
export const Tour = ({ welcome, onFailure, children, ...rest }: TourProps) => {
  const { registry, welcomeRef, failed, fail } = useTourHost(welcome, onFailure)
  return (
    <TourRegistryProvider value={registry}>
      <View ref={welcomeRef} style={FIXED.fill}>
        {children}
        {!failed && (
          <TourBoundary onError={fail}>
            <Layer {...rest} registry={registry} fail={fail} />
          </TourBoundary>
        )}
      </View>
    </TourRegistryProvider>
  )
}

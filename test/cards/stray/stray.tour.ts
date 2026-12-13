import type { TourCardSpec } from '../../../src/index.js'

export const PAUSE_CARD: TourCardSpec = {
  id: 'pause',
  revision: 1,
  title: 'Pause',
  body: 'Pause the drill at any time.',
}

export const pauseLabel = (paused: boolean): string =>
  paused ? 'Resume' : 'Pause'

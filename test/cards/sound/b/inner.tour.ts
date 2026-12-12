import type { TourCardSpec } from '../../../../src/index.js'

export const WELCOME_CARD: TourCardSpec = {
  id: 'welcome',
  revision: 2,
  title: 'Welcome',
  body: 'A card beside each control says what it does.',
  when: (seen) => Object.keys(seen).length === 0,
}

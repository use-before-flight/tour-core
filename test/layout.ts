import { afterEach, beforeEach } from 'bun:test'

// THE SUITE'S DOM PERFORMS NO LAYOUT, so an element says where it lies in
// the window with `data-rect="left top width height"`, and the tour's layer
// fills the window. Anything else has no size.
export const WINDOW = { width: 1000, height: 800 }

export const at = (left: number, top: number, width = 100, height = 40) =>
  `${left} ${top} ${width} ${height}`

export const testLayout = () => {
  const measure = HTMLElement.prototype.getBoundingClientRect
  beforeEach(() => {
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
      const given = this.dataset.rect?.split(' ').map(Number)
      if (given !== undefined) {
        const [x = 0, y = 0, width = 0, height = 0] = given
        return DOMRect.fromRect({ x, y, width, height })
      }
      if (this.dataset.testid === 'tour-layer') {
        return DOMRect.fromRect({ x: 0, y: 0, ...WINDOW })
      }
      return DOMRect.fromRect({ x: 0, y: 0, width: 0, height: 0 })
    }
  })
  afterEach(() => {
    HTMLElement.prototype.getBoundingClientRect = measure
  })
}

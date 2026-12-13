import { afterEach, describe, expect, it } from 'bun:test'
import { openedInBrowser } from '../../src/tour/openedInBrowser.js'

const added: Element[] = []

const add = (html: string): HTMLElement => {
  const holder = document.createElement('div')
  holder.innerHTML = html
  document.body.append(holder)
  added.push(holder)
  const first = holder.firstElementChild
  if (!(first instanceof HTMLElement)) throw new Error('Nothing was added.')
  return first
}

afterEach(() => {
  for (const holder of added.splice(0)) holder.remove()
})

describe('what a control has open in a browser', () => {
  it('is what its aria-controls names while it is expanded', () => {
    const picker = add(
      '<button aria-expanded="true" aria-controls="modes  speeds missing"></button>'
    )
    const modes = add('<ul id="modes"></ul>')
    const speeds = add('<ul id="speeds"></ul>')
    expect(openedInBrowser(picker)).toEqual([modes, speeds])
  })

  it('is nothing while it is collapsed, or names nothing', () => {
    add('<ul id="list"></ul>')
    for (const html of [
      '<button aria-expanded="false" aria-controls="list"></button>',
      '<button aria-controls="list"></button>',
      '<button aria-expanded="true"></button>',
      '<button aria-expanded="true" aria-controls=""></button>',
    ]) {
      expect(openedInBrowser(add(html))).toEqual([])
    }
  })

  it('reads the control alone, not what it holds', () => {
    const panel = add(
      '<section><button aria-expanded="true" aria-controls="inner"></button></section>'
    )
    add('<ul id="inner"></ul>')
    expect(openedInBrowser(panel)).toEqual([])
  })

  it('finds what it names in its own shadow root', () => {
    const host = add('<div></div>')
    const root = host.attachShadow({ mode: 'open' })
    root.innerHTML =
      '<button aria-expanded="true" aria-controls="list"></button><ul id="list"></ul>'
    const picker = root.querySelector('button')
    const list = root.querySelector('ul')
    if (picker === null || list === null) throw new Error('Not drawn.')
    expect(openedInBrowser(picker)).toEqual([list])
  })

  it('is nothing for what is not an element', () => {
    const notElement = {
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 1, height: 1 }),
      compareDocumentPosition: () => 0,
    }
    expect(openedInBrowser(notElement)).toEqual([])
  })
})

import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { afterEach } from 'bun:test'

// A DOM for every test, installed before any test module loads; and what
// a test renders is unmounted after it. Imported after the DOM is in
// place, because Testing Library binds to the document as it loads.
GlobalRegistrator.register()

const { cleanup } = await import('@testing-library/react')

afterEach(() => {
  cleanup()
})

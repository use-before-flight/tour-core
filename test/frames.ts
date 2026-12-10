import { afterEach, beforeEach } from 'bun:test'
import { act } from '@testing-library/react'

// ANIMATION FRAMES THE TEST RUNS ITSELF, so a look on the next frame, or a
// step of the frame loop, is something a test does rather than waits for.
export const testFrames = () => {
  let queued = new Map<number, FrameRequestCallback>()
  let last = 0
  const request = globalThis.requestAnimationFrame
  const cancel = globalThis.cancelAnimationFrame
  beforeEach(() => {
    queued = new Map()
    globalThis.requestAnimationFrame = (callback) => {
      last += 1
      queued.set(last, callback)
      return last
    }
    globalThis.cancelAnimationFrame = (id) => {
      if (typeof id === 'number') queued.delete(id)
    }
  })
  afterEach(() => {
    globalThis.requestAnimationFrame = request
    globalThis.cancelAnimationFrame = cancel
  })
  return {
    // Runs the frames asked for so far; those they ask for wait for the
    // next.
    next: () => {
      act(() => {
        const due = queued
        queued = new Map()
        for (const callback of due.values()) callback(0)
      })
    },
    waiting: () => queued.size,
  }
}

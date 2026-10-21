// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

// The icon chunk is the real one, except when a test asks for the next fetch of it to fail.
const chunk = vi.hoisted(() => ({ failNext: false }))
vi.mock('../content/icons', async (importOriginal) => {
  if (chunk.failNext) {
    chunk.failNext = false
    throw new Error('chunk unavailable')
  }
  return importOriginal()
})

/** A fresh copy of the loader: its store is module-level, so each test starts before the chunk. */
async function freshLoader() {
  vi.resetModules()
  return import('./icons')
}

// Importing the icon set in six weights takes about 6 s alone but over 30 s while the whole suite
// runs in parallel, so the limit leaves room for a busy machine.
const slow = 120_000

afterEach(cleanup)

describe('the icon loader', () => {
  // First, before any test has loaded the chunk for real: a mocked module that has once been
  // evaluated stays cached across vi.resetModules(), so the failing fetch has to come first.
  it(
    'forgets a failed fetch so the next attempt tries again',
    async () => {
      const { useIcon, iconSet } = await freshLoader()
      chunk.failNext = true
      await expect(iconSet()).rejects.toBeInstanceOf(Error)

      // The chunk comes back; the next subscriber's fetch succeeds without a reload.
      const { result } = renderHook(() => useIcon('dumbbell'))
      expect(result.current).toBeNull()
      await act(() => iconSet())
      expect(result.current).not.toBeNull()
    },
    slow,
  )

  it(
    'returns null until the chunk lands, then the icon, re-rendering each subscriber once',
    async () => {
      const { useIcon, iconSet } = await freshLoader()
      const renders = { a: 0, b: 0 }
      const a = renderHook(() => (renders.a++, useIcon('dumbbell')))
      const b = renderHook(() => (renders.b++, useIcon('no-such-key')))
      expect(a.result.current).toBeNull()
      expect(b.result.current).toBeNull()

      await act(() => iconSet())
      const icons = await iconSet()
      expect(a.result.current).toBe(icons.dumbbell)
      // An unknown key is a sparkle, never undefined.
      expect(b.result.current).toBe(icons.sparkles)
      expect(renders).toEqual({ a: 2, b: 2 })
    },
    slow,
  )

  it(
    'keeps stored keys like "constructor" from reaching Object.prototype',
    async () => {
      const { useIcon, iconSet } = await freshLoader()
      const { result } = renderHook(() => useIcon('constructor'))
      await act(() => iconSet())
      expect(result.current).toBe((await iconSet()).sparkles)
    },
    slow,
  )

  it(
    'is quiet when a subscriber leaves before the chunk lands',
    async () => {
      const { useIcon, iconSet } = await freshLoader()
      const gone = renderHook(() => useIcon('dumbbell'))
      gone.unmount()
      await expect(iconSet()).resolves.toBeTruthy()
    },
    slow,
  )
})

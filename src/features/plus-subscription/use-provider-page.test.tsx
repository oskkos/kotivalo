import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { rememberLeaving, useReturnFromProvider } from './use-provider-page'

function showPage(persisted: boolean) {
  const event = new Event('pageshow')
  Object.defineProperty(event, 'persisted', { value: persisted })
  window.dispatchEvent(event)
}

beforeEach(() => {
  window.sessionStorage.clear()
})

describe('Managing the subscription: coming back', () => {
  test('a page loaded again after leaving tells it once', () => {
    rememberLeaving()
    const onReturn = vi.fn()

    renderHook(() => {
      useReturnFromProvider(onReturn)
    })
    showPage(true)

    expect(onReturn).toHaveBeenCalledTimes(1)
  })

  test('a page shown as it was left tells it', () => {
    const onReturn = vi.fn()
    renderHook(() => {
      useReturnFromProvider(onReturn)
    })
    rememberLeaving()

    showPage(false)
    expect(onReturn).not.toHaveBeenCalled()
    showPage(true)
    expect(onReturn).toHaveBeenCalledTimes(1)
  })

  test('an ordinary visit tells nothing', () => {
    const onReturn = vi.fn()

    renderHook(() => {
      useReturnFromProvider(onReturn)
    })
    showPage(true)

    expect(onReturn).not.toHaveBeenCalled()
  })
})

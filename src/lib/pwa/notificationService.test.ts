import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getNotificationPermission,
  requestNotificationPermission,
  showSystemNotification,
} from './notificationService'

afterEach(() => {
  vi.unstubAllGlobals()
})

// Makes a fake browser "Notification" that records what is created.
function stubNotification(
  permission: 'default' | 'granted' | 'denied',
  requestResult: 'default' | 'granted' | 'denied' = permission,
) {
  const created: Array<{ title: string; options: unknown }> = []
  class FakeNotification {
    static permission = permission
    static requestPermission = async () => requestResult
    constructor(title: string, options?: unknown) {
      created.push({ title, options })
    }
  }
  vi.stubGlobal('Notification', FakeNotification)
  return created
}

describe('without a notification feature', () => {
  it('reports "unsupported" and shows nothing', async () => {
    vi.stubGlobal('Notification', undefined)
    expect(getNotificationPermission()).toBe('unsupported')
    expect(await requestNotificationPermission()).toBe('unsupported')
    expect(
      await showSystemNotification({ title: 't', body: 'b', tag: 'x' }),
    ).toBe(false)
  })
})

describe('getNotificationPermission', () => {
  it('returns what the browser says', () => {
    stubNotification('default')
    expect(getNotificationPermission()).toBe('default')
    stubNotification('granted')
    expect(getNotificationPermission()).toBe('granted')
    stubNotification('denied')
    expect(getNotificationPermission()).toBe('denied')
  })
})

describe('requestNotificationPermission', () => {
  it('returns the answer of the user', async () => {
    stubNotification('default', 'granted')
    expect(await requestNotificationPermission()).toBe('granted')
  })

  it('falls back to the current state when the request fails', async () => {
    class BrokenNotification {
      static permission = 'default'
      static requestPermission = async () => {
        throw new Error('not allowed here')
      }
    }
    vi.stubGlobal('Notification', BrokenNotification)
    expect(await requestNotificationPermission()).toBe('default')
  })
})

describe('showSystemNotification', () => {
  it('shows nothing when permission is not granted', async () => {
    const created = stubNotification('default')
    expect(
      await showSystemNotification({ title: 't', body: 'b', tag: 'x' }),
    ).toBe(false)
    expect(created).toHaveLength(0)

    const deniedCreated = stubNotification('denied')
    expect(
      await showSystemNotification({ title: 't', body: 'b', tag: 'x' }),
    ).toBe(false)
    expect(deniedCreated).toHaveLength(0)
  })

  it('shows the notification directly when there is no service worker', async () => {
    const created = stubNotification('granted')
    const shown = await showSystemNotification({
      title: 'یادآور نوبت',
      body: 'متن',
      tag: 'k1',
    })
    expect(shown).toBe(true)
    expect(created).toHaveLength(1)
    expect(created[0]?.title).toBe('یادآور نوبت')
  })
})

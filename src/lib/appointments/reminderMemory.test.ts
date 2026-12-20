import { describe, expect, it } from 'vitest'
import type { SimpleStorage } from '../backup/lastBackup'
import {
  NOTIFIED_REMINDERS_STORAGE_KEY,
  pruneNotifiedKeys,
  readNotifiedKeys,
  saveNotifiedKeys,
} from './reminderMemory'

// A tiny fake of localStorage.
function makeStorage(initial: Record<string, string> = {}): SimpleStorage & {
  data: Map<string, string>
} {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value)
    },
  }
}

describe('readNotifiedKeys and saveNotifiedKeys', () => {
  it('gives an empty set when nothing is stored', () => {
    expect(readNotifiedKeys(makeStorage())).toEqual(new Set())
  })

  it('reads back what was saved', () => {
    const storage = makeStorage()
    const keys = new Set(['2026-12-09|a1|1080|60', '2026-12-09|a2|1200|15'])
    expect(saveNotifiedKeys(keys, storage)).toBe(true)
    expect(readNotifiedKeys(storage)).toEqual(keys)
  })

  it('gives an empty set for damaged text', () => {
    const storage = makeStorage({ [NOTIFIED_REMINDERS_STORAGE_KEY]: '{not json' })
    expect(readNotifiedKeys(storage)).toEqual(new Set())
  })

  it('gives an empty set when the stored value is not a list', () => {
    const storage = makeStorage({ [NOTIFIED_REMINDERS_STORAGE_KEY]: '{"a":1}' })
    expect(readNotifiedKeys(storage)).toEqual(new Set())
  })

  it('ignores items that are not texts', () => {
    const storage = makeStorage({
      [NOTIFIED_REMINDERS_STORAGE_KEY]: JSON.stringify(['ok', 5, null, { a: 1 }]),
    })
    expect(readNotifiedKeys(storage)).toEqual(new Set(['ok']))
  })

  it('works without storage', () => {
    expect(readNotifiedKeys(null)).toEqual(new Set())
    expect(saveNotifiedKeys(new Set(['x']), null)).toBe(false)
  })

  it('reports false when the storage refuses to write', () => {
    const storage: SimpleStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('full')
      },
    }
    expect(saveNotifiedKeys(new Set(['x']), storage)).toBe(false)
  })
})

describe('pruneNotifiedKeys', () => {
  it('keeps today, yesterday and later, and drops older days', () => {
    const keys = new Set([
      '2026-12-07|a|1080|60',
      '2026-12-08|b|1080|60',
      '2026-12-09|c|1080|60',
      '2026-12-10|d|30|60',
    ])
    expect(pruneNotifiedKeys(keys, '2026-12-09')).toEqual(
      new Set(['2026-12-08|b|1080|60', '2026-12-09|c|1080|60', '2026-12-10|d|30|60']),
    )
  })

  it('drops keys without a valid date', () => {
    const keys = new Set(['garbage', '2026-1-9|x|1|1', '2026-12-09|ok|1080|60'])
    expect(pruneNotifiedKeys(keys, '2026-12-09')).toEqual(
      new Set(['2026-12-09|ok|1080|60']),
    )
  })

  it('works over a month border', () => {
    const keys = new Set(['2026-11-30|a|1|60', '2026-11-29|b|1|60'])
    expect(pruneNotifiedKeys(keys, '2026-12-01')).toEqual(new Set(['2026-11-30|a|1|60']))
  })
})

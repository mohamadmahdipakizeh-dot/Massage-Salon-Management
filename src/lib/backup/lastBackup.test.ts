import { describe, expect, it } from 'vitest'
import {
  LAST_BACKUP_STORAGE_KEY,
  getTehranDateAndMinute,
  readLastBackupTime,
  saveLastBackupTime,
} from './lastBackup'
import type { SimpleStorage } from './lastBackup'

// A tiny fake storage that keeps values in a plain object.
function makeFakeStorage(): SimpleStorage & { values: Record<string, string> } {
  const values: Record<string, string> = {}
  return {
    values,
    getItem: (key) => values[key] ?? null,
    setItem: (key, value) => {
      values[key] = value
    },
  }
}

const NOW = new Date('2026-11-29T16:45:00Z')

describe('saveLastBackupTime and readLastBackupTime', () => {
  it('reads back the time that was saved', () => {
    const storage = makeFakeStorage()
    expect(saveLastBackupTime(NOW, storage)).toBe(true)
    expect(readLastBackupTime(storage)?.getTime()).toBe(NOW.getTime())
  })

  it('returns null when nothing was saved', () => {
    expect(readLastBackupTime(makeFakeStorage())).toBe(null)
  })

  it.each(['', 'abc', '-5', '0'])('ignores a stored value that is not a time: "%s"', (text) => {
    const storage = makeFakeStorage()
    storage.values[LAST_BACKUP_STORAGE_KEY] = text
    expect(readLastBackupTime(storage)).toBe(null)
  })

  it('returns false when the storage refuses to write', () => {
    const storage: SimpleStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota')
      },
    }
    expect(saveLastBackupTime(NOW, storage)).toBe(false)
  })

  it('copes with a missing storage', () => {
    expect(saveLastBackupTime(NOW, null)).toBe(false)
    expect(readLastBackupTime(null)).toBe(null)
  })
})

describe('getTehranDateAndMinute', () => {
  it('uses Asia/Tehran time', () => {
    expect(getTehranDateAndMinute(NOW)).toEqual({ date: '2026-11-29', minute: 20 * 60 + 15 })
  })

  it('moves to the next day after Tehran midnight', () => {
    // 21:00 UTC is 00:30 the next day in Tehran (UTC+03:30).
    expect(getTehranDateAndMinute(new Date('2026-11-29T21:00:00Z'))).toEqual({
      date: '2026-11-30',
      minute: 30,
    })
  })
})

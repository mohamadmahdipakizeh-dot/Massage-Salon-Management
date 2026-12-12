import { describe, expect, it } from 'vitest'
import { getStorageStatusText } from './storageMessages'
import type { StorageViewState } from './storageMessages'

describe('getStorageStatusText', () => {
  it('gives a different, non-empty text for every state', () => {
    const states: StorageViewState[] = ['checking', 'persisted', 'not_persisted', 'unsupported']
    const texts = states.map(getStorageStatusText)
    expect(texts.every((text) => text.length > 0)).toBe(true)
    expect(new Set(texts).size).toBe(states.length)
  })

  it('does not call the persisted state a backup or a guarantee', () => {
    const text = getStorageStatusText('persisted')
    expect(text).toContain('فعال است')
    expect(text).not.toContain('پشتیبان')
  })
})

import { describe, expect, it } from 'vitest'
import {
  getPersistentStorageStatus,
  requestPersistentStorage,
  type StorageManagerLike,
} from './persistentStorage'

// Builds a fake storage object and counts how often persist() was called.
function makeStorage(persisted: boolean, grant: boolean) {
  let persistCalls = 0
  const storage: StorageManagerLike = {
    persisted: async () => persisted,
    persist: async () => {
      persistCalls += 1
      return grant
    },
  }
  return { storage, getPersistCalls: () => persistCalls }
}

describe('getPersistentStorageStatus', () => {
  it('reports unsupported when there is no storage object', async () => {
    expect(await getPersistentStorageStatus(undefined)).toBe('unsupported')
  })

  it('reports persisted and not_persisted from the browser answer', async () => {
    expect(await getPersistentStorageStatus(makeStorage(true, true).storage)).toBe('persisted')
    expect(await getPersistentStorageStatus(makeStorage(false, true).storage)).toBe('not_persisted')
  })

  it('reports not_persisted when the check throws', async () => {
    const broken: StorageManagerLike = {
      persisted: async () => {
        throw new Error('boom')
      },
      persist: async () => true,
    }
    expect(await getPersistentStorageStatus(broken)).toBe('not_persisted')
  })
})

describe('requestPersistentStorage', () => {
  it('reports unsupported when there is no storage object', async () => {
    expect(await requestPersistentStorage(undefined)).toBe('unsupported')
  })

  it('does not ask again when already persisted', async () => {
    const { storage, getPersistCalls } = makeStorage(true, true)
    expect(await requestPersistentStorage(storage)).toBe('persisted')
    expect(getPersistCalls()).toBe(0)
  })

  it('returns persisted when the browser grants the request', async () => {
    const { storage, getPersistCalls } = makeStorage(false, true)
    expect(await requestPersistentStorage(storage)).toBe('persisted')
    expect(getPersistCalls()).toBe(1)
  })

  it('returns not_persisted when the browser refuses', async () => {
    const { storage } = makeStorage(false, false)
    expect(await requestPersistentStorage(storage)).toBe('not_persisted')
  })

  it('returns not_persisted when persist() throws', async () => {
    const broken: StorageManagerLike = {
      persisted: async () => false,
      persist: async () => {
        throw new Error('boom')
      },
    }
    expect(await requestPersistentStorage(broken)).toBe('not_persisted')
  })
})

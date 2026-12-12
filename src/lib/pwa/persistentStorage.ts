// Persistent storage helpers (Phase 8.14a).
//
// By default a browser may delete the data of a website (including our
// IndexedDB database) when the device runs low on disk space. "Persistent
// storage" is a request that asks the browser NOT to do that automatically.
//
// Important limits:
//  - It is a request, not a guarantee. The browser decides (Chrome decides
//    silently, Firefox asks the user, Safari uses its own rules).
//  - It does NOT protect against the user clearing site data manually, and it
//    is NOT a backup. Regular backups from Settings are still required.

// The three situations the UI needs to tell apart.
export type PersistentStorageStatus =
  | 'persisted' // the browser promised not to clear the data automatically
  | 'not_persisted' // the browser may clear the data if space runs low
  | 'unsupported' // this browser has no such feature

// The small part of `navigator.storage` we use. Declaring it here lets the
// tests pass a fake object instead of the real browser one.
export interface StorageManagerLike {
  persisted: () => Promise<boolean>
  persist: () => Promise<boolean>
}

// Returns the real `navigator.storage`, or undefined when it does not exist
// (old browsers, insecure http pages, or the test environment).
function getBrowserStorage(): StorageManagerLike | undefined {
  if (typeof navigator === 'undefined') return undefined
  return navigator.storage
}

// Reads the current status WITHOUT asking the browser for anything.
// Used by the Settings screen to show the state.
export async function getPersistentStorageStatus(
  storage: StorageManagerLike | undefined = getBrowserStorage(),
): Promise<PersistentStorageStatus> {
  if (!storage || typeof storage.persisted !== 'function') return 'unsupported'
  try {
    return (await storage.persisted()) ? 'persisted' : 'not_persisted'
  } catch {
    // A failing check must never break the app; report "not persisted".
    return 'not_persisted'
  }
}

// Asks the browser to make the storage persistent and returns the result.
// If it is already persistent, nothing is requested again.
export async function requestPersistentStorage(
  storage: StorageManagerLike | undefined = getBrowserStorage(),
): Promise<PersistentStorageStatus> {
  if (!storage || typeof storage.persist !== 'function') return 'unsupported'
  try {
    if (await getPersistentStorageStatus(storage) === 'persisted') {
      return 'persisted'
    }
    // persist() resolves to true when granted and false when refused.
    return (await storage.persist()) ? 'persisted' : 'not_persisted'
  } catch {
    return 'not_persisted'
  }
}

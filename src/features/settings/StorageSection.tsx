import { useEffect, useState } from 'react'
import {
  getPersistentStorageStatus,
  requestPersistentStorage,
} from '../../lib/pwa/persistentStorage'
import {
  STORAGE_DESCRIPTION,
  STORAGE_LIMITS_NOTE,
  STORAGE_REFUSED_HINT,
  STORAGE_REQUEST_BUTTON,
  STORAGE_REQUEST_BUTTON_WORKING,
  STORAGE_TITLE,
  getStorageStatusText,
} from './storageMessages'
import type { StorageViewState } from './storageMessages'

// The "Persistent storage" card of the Settings screen (Phase 8.14a).
//
// It shows whether the browser has promised not to clear our data
// automatically, and lets the user ask again. It only READS and REQUESTS;
// it never changes the stored data.
function StorageSection() {
  const [state, setState] = useState<StorageViewState>('checking')
  const [isRequesting, setIsRequesting] = useState(false)
  // True after a request the browser refused (shows an explanation).
  const [wasRefused, setWasRefused] = useState(false)

  // Read the current status once, when the card appears.
  useEffect(() => {
    // Prevents setting state if the user left the screen before the answer.
    let isCancelled = false
    void getPersistentStorageStatus().then((status) => {
      if (!isCancelled) setState(status)
    })
    return () => {
      isCancelled = true
    }
  }, [])

  // Runs when the user presses the request button.
  async function handleRequest() {
    setIsRequesting(true)
    setWasRefused(false)
    const status = await requestPersistentStorage()
    setState(status)
    // The browser answered "no": tell the user what that means.
    setWasRefused(status === 'not_persisted')
    setIsRequesting(false)
  }

  return (
    <section className="settings-card" aria-labelledby="storage-title">
      <h2 id="storage-title" className="settings-card__title">
        {STORAGE_TITLE}
      </h2>
      <p className="settings-card__text">{STORAGE_DESCRIPTION}</p>

      {/* aria-live: the status text changes after the browser answers. */}
      <p className="settings-card__status" aria-live="polite">
        {getStorageStatusText(state)}
      </p>

      {/* The button only makes sense while the data is not yet protected. */}
      {state === 'not_persisted' && (
        <button
          type="button"
          className="button button--primary settings-card__action"
          onClick={() => void handleRequest()}
          disabled={isRequesting}
        >
          {isRequesting ? STORAGE_REQUEST_BUTTON_WORKING : STORAGE_REQUEST_BUTTON}
        </button>
      )}

      {wasRefused && <p className="settings-card__hint">{STORAGE_REFUSED_HINT}</p>}

      <p className="settings-card__warning">{STORAGE_LIMITS_NOTE}</p>
    </section>
  )
}

export default StorageSection

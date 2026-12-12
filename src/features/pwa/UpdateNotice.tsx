import { useRegisterSW } from 'virtual:pwa-register/react'
import './UpdateNotice.css'
import {
  OFFLINE_CLOSE_LABEL,
  OFFLINE_READY_TEXT,
  UPDATE_BUTTON_LABEL,
  UPDATE_LATER_LABEL,
  UPDATE_READY_TEXT,
  UPDATE_SAVE_HINT,
} from './pwaMessages'

// How often an app that stays open checks for a new version (1 hour).
// Without this the check would only happen when the page is opened again.
const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000

// Registers the service worker and shows a small notice when:
//  1. a new version of the app is ready (the user chooses when to reload), or
//  2. the app files were saved for offline use for the first time.
// It renders nothing at all the rest of the time.
export default function UpdateNotice() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    // Called once the service worker is registered; sets up the hourly check.
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return
      setInterval(() => {
        // Skip the check while offline; it would only fail.
        if (navigator.onLine) void registration.update()
      }, UPDATE_CHECK_INTERVAL_MS)
    },
  })

  // Nothing to show.
  if (!needRefresh && !offlineReady) return null

  // A waiting update is more important than the offline message.
  if (needRefresh) {
    return (
      <div className="update-notice" role="status" aria-live="polite">
        <p className="update-notice__text">
          <strong>{UPDATE_READY_TEXT}</strong>
          <span className="update-notice__hint">{UPDATE_SAVE_HINT}</span>
        </p>
        <div className="update-notice__actions">
          {/* `true` = reload the page right after the new version activates. */}
          <button
            type="button"
            className="button button--primary"
            onClick={() => void updateServiceWorker(true)}
          >
            {UPDATE_BUTTON_LABEL}
          </button>
          {/* Dismiss only hides the notice; the update stays waiting and is
              applied the next time the app is opened from scratch. */}
          <button
            type="button"
            className="update-notice__secondary"
            onClick={() => setNeedRefresh(false)}
          >
            {UPDATE_LATER_LABEL}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="update-notice" role="status" aria-live="polite">
      <p className="update-notice__text">{OFFLINE_READY_TEXT}</p>
      <div className="update-notice__actions">
        <button
          type="button"
          className="update-notice__secondary"
          onClick={() => setOfflineReady(false)}
        >
          {OFFLINE_CLOSE_LABEL}
        </button>
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import {
  forgetBackupFolder,
  getFolderPermission,
  isFolderPickerSupported,
  loadBackupFolder,
  pickBackupFolder,
  requestFolderPermission,
  runFolderWriteTest,
  saveBackupFolder,
} from '../../lib/backup/folderAccess'
import type {
  DirectoryHandleLike,
  FolderPermission,
  FolderTestStep,
} from '../../lib/backup/folderAccess'
import SettingsNotice from './SettingsNotice'
import type { Notice } from './SettingsNotice'
import {
  PROBE_ALL_OK,
  PROBE_BROWSER_LABEL,
  PROBE_CHECK_BUTTON,
  PROBE_DESCRIPTION,
  PROBE_FORGET_BUTTON,
  PROBE_FORGOTTEN,
  PROBE_MODE_BROWSER,
  PROBE_MODE_INSTALLED,
  PROBE_NO_STORED_FOLDER,
  PROBE_PERMISSION_LABEL,
  PROBE_PICKER_NO,
  PROBE_PICKER_YES,
  PROBE_PICK_BUTTON,
  PROBE_PICK_BUTTON_WORKING,
  PROBE_PICK_CANCELLED,
  PROBE_REQUEST_BUTTON,
  PROBE_SOME_FAILED,
  PROBE_STEPS_TO_FOLLOW,
  PROBE_STORED_FOLDER,
  PROBE_TITLE,
  getPermissionText,
  getPickFailedText,
  getStepLabel,
} from './folderProbeMessages'
import './FolderProbeSection.css'

// True when the app runs as an installed app (its own window), false inside a
// normal browser tab.
function isInstalledApp(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches
}

// A TEMPORARY card of the Settings screen (Phase 8.16). It tests whether this
// device lets the app write files into a folder the user picked, and whether
// that permission is still there after the app is closed and opened again.
// It changes no app data. It will be removed once the real automatic backup
// is built from what the test shows.
function FolderProbeSection() {
  const isSupported = isFolderPickerSupported()
  const [isInstalled] = useState(() => isInstalledApp())
  // The folder that was stored by an earlier test (kept as a handle, because
  // asking for permission must happen directly in a click).
  const [storedHandle, setStoredHandle] = useState<DirectoryHandleLike | null>(null)
  const [permission, setPermission] = useState<FolderPermission | null>(null)
  const [steps, setSteps] = useState<FolderTestStep[] | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)

  // When the card opens, look for a folder stored earlier.
  useEffect(() => {
    let isCancelled = false

    async function loadStored() {
      const handle = await loadBackupFolder()
      if (isCancelled || handle === null) return
      setStoredHandle(handle)
      const state = await getFolderPermission(handle)
      if (!isCancelled) setPermission(state)
    }

    void loadStored()
    return () => {
      isCancelled = true
    }
  }, [])

  // Runs the write test in a folder and shows the result.
  async function runTest(handle: DirectoryHandleLike) {
    const result = await runFolderWriteTest(handle)
    setSteps(result)
    const allOk = result.length > 0 && result.every((step) => step.ok)
    setNotice(
      allOk
        ? { kind: 'success', text: PROBE_ALL_OK }
        : { kind: 'error', text: PROBE_SOME_FAILED },
    )
  }

  // "Choose folder": the picker must be the FIRST thing that happens in the
  // click, otherwise the browser refuses it.
  async function handlePick() {
    setNotice(null)
    setSteps(null)
    const picked = await pickBackupFolder()
    if (!picked.ok) {
      if (picked.reason === 'cancelled') {
        setNotice({ kind: 'error', text: PROBE_PICK_CANCELLED })
      } else {
        setNotice({
          kind: 'error',
          text: getPickFailedText(picked.reason, picked.detail),
        })
      }
      return
    }

    setIsBusy(true)
    await saveBackupFolder(picked.handle)
    setStoredHandle(picked.handle)
    setPermission(await getFolderPermission(picked.handle))
    await runTest(picked.handle)
    setIsBusy(false)
  }

  // "Check the stored folder": the main question of the test. After the app
  // was closed and opened again, does the browser still allow writing?
  async function handleCheck() {
    setNotice(null)
    setSteps(null)
    const handle = storedHandle ?? (await loadBackupFolder())
    if (handle === null) {
      setNotice({ kind: 'error', text: PROBE_NO_STORED_FOLDER })
      return
    }

    setIsBusy(true)
    setStoredHandle(handle)
    const state = await getFolderPermission(handle)
    setPermission(state)
    if (state === 'granted') {
      await runTest(handle)
    }
    setIsBusy(false)
  }

  // "Ask again": the browser's permission question; it must be called
  // directly in the click.
  async function handleRequest() {
    if (storedHandle === null) return
    setNotice(null)
    setSteps(null)
    const state = await requestFolderPermission(storedHandle)
    setIsBusy(true)
    setPermission(state)
    if (state === 'granted') {
      await runTest(storedHandle)
    }
    setIsBusy(false)
  }

  async function handleForget() {
    await forgetBackupFolder()
    setStoredHandle(null)
    setPermission(null)
    setSteps(null)
    setNotice({ kind: 'success', text: PROBE_FORGOTTEN })
  }

  return (
    <section className="settings-card" aria-labelledby="folder-probe-title">
      <h2 id="folder-probe-title" className="settings-card__title">
        {PROBE_TITLE}
      </h2>
      <p className="settings-card__text">{PROBE_DESCRIPTION}</p>
      <p className="settings-card__hint">{PROBE_STEPS_TO_FOLLOW}</p>

      {/* What this device can do. */}
      <ul className="folder-probe__facts">
        <li>{isInstalled ? PROBE_MODE_INSTALLED : PROBE_MODE_BROWSER}</li>
        <li>{isSupported ? PROBE_PICKER_YES : PROBE_PICKER_NO}</li>
        <li>
          {PROBE_BROWSER_LABEL}{' '}
          <bdi dir="ltr" className="folder-probe__agent">
            {navigator.userAgent}
          </bdi>
        </li>
        {storedHandle !== null && (
          <li>
            {PROBE_STORED_FOLDER} <bdi dir="ltr">{storedHandle.name}</bdi>
          </li>
        )}
        {permission !== null && (
          <li>
            {PROBE_PERMISSION_LABEL} {getPermissionText(permission)}
          </li>
        )}
      </ul>

      {isSupported && (
        <div className="settings-actions">
          <button
            type="button"
            className="button button--primary"
            onClick={() => void handlePick()}
            disabled={isBusy}
          >
            {isBusy ? PROBE_PICK_BUTTON_WORKING : PROBE_PICK_BUTTON}
          </button>

          {storedHandle !== null && (
            <button
              type="button"
              className="button button--secondary"
              onClick={() => void handleCheck()}
              disabled={isBusy}
            >
              {PROBE_CHECK_BUTTON}
            </button>
          )}

          {storedHandle !== null && permission === 'prompt' && (
            <button
              type="button"
              className="button button--secondary"
              onClick={() => void handleRequest()}
              disabled={isBusy}
            >
              {PROBE_REQUEST_BUTTON}
            </button>
          )}

          {storedHandle !== null && (
            <button
              type="button"
              className="button button--ghost"
              onClick={() => void handleForget()}
              disabled={isBusy}
            >
              {PROBE_FORGET_BUTTON}
            </button>
          )}
        </div>
      )}

      {/* The result of each step. */}
      {steps !== null && (
        <ul className="folder-probe__steps">
          {steps.map((step) => (
            <li
              key={step.id}
              className={step.ok ? 'folder-probe__step--ok' : 'folder-probe__step--fail'}
            >
              {step.ok ? '✓' : '✗'} {getStepLabel(step.id)}
              {step.detail !== null && (
                <bdi dir="ltr" className="folder-probe__detail">
                  {step.detail}
                </bdi>
              )}
            </li>
          ))}
        </ul>
      )}

      {notice !== null && <SettingsNotice notice={notice} />}
    </section>
  )
}

export default FolderProbeSection

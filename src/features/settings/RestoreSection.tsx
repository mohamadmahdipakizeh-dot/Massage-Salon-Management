import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { AlertIcon } from '../../app/icons'
import { parseBackup, serializeBackup } from '../../lib/backup/backupFormat'
import type { BackupFile } from '../../lib/backup/backupFormat'
import {
  createBackupFromDatabase,
  restoreFromBackupText,
} from '../../lib/backup/backupService'
import { downloadTextFile } from '../../lib/backup/downloadFile'
import {
  getProtectiveBackupFileName,
  isBackupFileTooLarge,
  needsProtectiveBackup,
} from '../../lib/backup/restoreHelpers'
import SettingsNotice from './SettingsNotice'
import type { Notice } from './SettingsNotice'
import {
  CANCEL_SELECTION_BUTTON,
  CHOOSE_FILE_BUTTON,
  CHOOSE_OTHER_FILE_BUTTON,
  CONFIRM_NO,
  CONFIRM_TITLE,
  CONFIRM_YES,
  FACT_CREATED_AT,
  FACT_CURRENT_DATA,
  FACT_FILE_CONTENT,
  FILE_IS_VALID,
  FILE_READ_ERROR_MESSAGE,
  FILE_TOO_LARGE_MESSAGE,
  PROTECTIVE_BUTTON,
  PROTECTIVE_ERROR_MESSAGE,
  PROTECTIVE_NOT_NEEDED,
  PROTECTIVE_TEXT,
  PROTECTIVE_TITLE,
  READING_FILE,
  REPLACE_BUTTON,
  REPLACE_BUTTON_WORKING,
  RESTORE_DESCRIPTION,
  RESTORE_FAILED_MESSAGE,
  RESTORE_TITLE,
  SAVED_CHECKBOX_LABEL,
  formatCounts,
  formatMoment,
  getConfirmText,
  getInvalidFileMessage,
  getProtectiveDoneMessage,
  getRestoreDoneMessage,
} from './settingsMessages'

type Counts = BackupFile['counts']

// Everything the screen needs to know about the file the user selected AFTER
// it passed the check. `text` is kept so that the restore can run on exactly
// the text that was checked.
interface SelectedBackup {
  fileName: string
  text: string
  // ISO text: when the backup file was created.
  createdAt: string
  fileCounts: Counts
  // What the app holds right now (what the restore would replace).
  currentCounts: Counts
}

// What the screen is busy with right now (null = nothing).
type Busy = 'reading' | 'protective' | 'restoring' | null

// The "Restore" card of the Settings screen (Phase 8.10).
//
// Steps for the user: choose a file -> the file is checked -> (if the app has
// data) download a protective backup of the current data and tick the box ->
// press "replace" -> confirm. Nothing is changed before the final confirmation,
// and an invalid file never changes anything.
function RestoreSection() {
  const [selected, setSelected] = useState<SelectedBackup | null>(null)
  // The protective backup of the current data was downloaded.
  const [protectiveDownloaded, setProtectiveDownloaded] = useState(false)
  // Counts inside the protective backup (for the message).
  const [protectiveCounts, setProtectiveCounts] = useState<Counts | null>(null)
  // The user ticked "I saved the protective backup".
  const [savedChecked, setSavedChecked] = useState(false)
  const [isConfirming, setIsConfirming] = useState(false)
  const [busy, setBusy] = useState<Busy>(null)
  const [notice, setNotice] = useState<Notice | null>(null)

  // The hidden <input type="file">; the visible button clicks it.
  const fileInputRef = useRef<HTMLInputElement>(null)
  // The confirmation panel; it gets the focus when it opens.
  const confirmRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isConfirming) confirmRef.current?.focus()
  }, [isConfirming])

  // Forgets the selected file and every step done for it.
  function clearSelection() {
    setSelected(null)
    setProtectiveDownloaded(false)
    setProtectiveCounts(null)
    setSavedChecked(false)
    setIsConfirming(false)
  }

  // Runs when the user chooses a file: reads it and checks it. Nothing is changed.
  async function handleFileChosen(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    // Clear the input, so choosing the SAME file again fires a new event.
    input.value = ''
    if (file === undefined) return

    clearSelection()
    setNotice(null)
    setBusy('reading')
    try {
      if (isBackupFileTooLarge(file.size)) {
        setNotice({ kind: 'error', text: FILE_TOO_LARGE_MESSAGE })
        return
      }

      const text = await file.text()
      const parsed = parseBackup(text)
      if (!parsed.ok) {
        setNotice({ kind: 'error', text: getInvalidFileMessage(parsed.error) })
        return
      }

      // Read what the app holds now, to show what would be replaced.
      const current = await createBackupFromDatabase()
      setSelected({
        fileName: file.name,
        text,
        createdAt: parsed.backup.createdAt,
        fileCounts: parsed.backup.counts,
        currentCounts: current.counts,
      })
    } catch (error) {
      console.error('MSM: reading the backup file failed.', error)
      setNotice({ kind: 'error', text: FILE_READ_ERROR_MESSAGE })
    } finally {
      setBusy(null)
    }
  }

  // Downloads a backup of the CURRENT data, before it is replaced.
  async function handleProtectiveDownload() {
    setBusy('protective')
    setNotice(null)
    try {
      const now = new Date()
      const snapshot = await createBackupFromDatabase(now)
      downloadTextFile(getProtectiveBackupFileName(now), serializeBackup(snapshot))
      setProtectiveCounts(snapshot.counts)
      setProtectiveDownloaded(true)
    } catch (error) {
      console.error('MSM: creating the protective backup failed.', error)
      setNotice({ kind: 'error', text: PROTECTIVE_ERROR_MESSAGE })
    } finally {
      setBusy(null)
    }
  }

  // Runs after the user confirmed: replaces the data with the file content.
  async function handleRestoreConfirmed() {
    if (selected === null) return
    setBusy('restoring')
    try {
      const result = await restoreFromBackupText(selected.text)
      if (result.ok) {
        clearSelection()
        setNotice({ kind: 'success', text: getRestoreDoneMessage(result.counts) })
      } else if (result.reason === 'invalid_file') {
        // Cannot normally happen (the file was checked), but never hide it.
        setIsConfirming(false)
        setNotice({ kind: 'error', text: getInvalidFileMessage(result.error) })
      } else {
        setIsConfirming(false)
        setNotice({ kind: 'error', text: RESTORE_FAILED_MESSAGE })
      }
    } finally {
      setBusy(null)
    }
  }

  const needsProtective =
    selected !== null && needsProtectiveBackup(selected.currentCounts)
  // The "replace" button works only when the safety steps are done.
  const canReplace =
    selected !== null &&
    (!needsProtective || (protectiveDownloaded && savedChecked))
  const isBusy = busy !== null

  return (
    <section className="settings-card" aria-labelledby="restore-title">
      <h2 id="restore-title" className="settings-card__title">
        {RESTORE_TITLE}
      </h2>
      <p className="settings-card__text">{RESTORE_DESCRIPTION}</p>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(event) => void handleFileChosen(event)}
      />
      <button
        type="button"
        className="button button--secondary settings-card__action"
        onClick={() => fileInputRef.current?.click()}
        disabled={isBusy}
      >
        {selected === null ? CHOOSE_FILE_BUTTON : CHOOSE_OTHER_FILE_BUTTON}
      </button>

      {busy === 'reading' && <p className="settings-card__hint">{READING_FILE}</p>}

      {notice !== null && <SettingsNotice notice={notice} />}

      {selected !== null && (
        <div className="restore-ready">
          <p className="restore-ready__ok">{FILE_IS_VALID}</p>
          <p className="settings-notice__file">
            <bdi dir="ltr">{selected.fileName}</bdi>
          </p>

          <dl className="settings-facts">
            <div className="settings-facts__row">
              <dt>{FACT_CREATED_AT}</dt>
              <dd>{formatMoment(new Date(selected.createdAt))}</dd>
            </div>
            <div className="settings-facts__row">
              <dt>{FACT_FILE_CONTENT}</dt>
              <dd>{formatCounts(selected.fileCounts)}</dd>
            </div>
            <div className="settings-facts__row">
              <dt>{FACT_CURRENT_DATA}</dt>
              <dd>{formatCounts(selected.currentCounts)}</dd>
            </div>
          </dl>

          {/* ----- Protective backup of the current data ----- */}
          {needsProtective ? (
            <div className="restore-step">
              <h3 className="restore-step__title">{PROTECTIVE_TITLE}</h3>
              <p className="settings-card__text">{PROTECTIVE_TEXT}</p>
              <button
                type="button"
                className="button button--primary settings-card__action"
                onClick={() => void handleProtectiveDownload()}
                disabled={isBusy}
              >
                {PROTECTIVE_BUTTON}
              </button>
              {protectiveDownloaded && protectiveCounts !== null && (
                <p className="restore-step__done">
                  {getProtectiveDoneMessage(protectiveCounts)}
                </p>
              )}
              <label className="restore-step__check">
                <input
                  type="checkbox"
                  checked={savedChecked}
                  onChange={(event) => setSavedChecked(event.target.checked)}
                  disabled={!protectiveDownloaded || isBusy}
                />
                <span>{SAVED_CHECKBOX_LABEL}</span>
              </label>
            </div>
          ) : (
            <p className="settings-card__hint">{PROTECTIVE_NOT_NEEDED}</p>
          )}

          {/* ----- Replace ----- */}
          <div className="settings-actions">
            <button
              type="button"
              className="button button--danger"
              onClick={() => setIsConfirming(true)}
              disabled={!canReplace || isBusy}
            >
              {busy === 'restoring' ? REPLACE_BUTTON_WORKING : REPLACE_BUTTON}
            </button>
            <button
              type="button"
              className="button button--secondary"
              onClick={clearSelection}
              disabled={isBusy}
            >
              {CANCEL_SELECTION_BUTTON}
            </button>
          </div>

          {/* ----- Final confirmation ----- */}
          {isConfirming && (
            <div
              ref={confirmRef}
              className="settings-confirm"
              role="alert"
              tabIndex={-1}
            >
              <AlertIcon />
              <div>
                <p className="settings-confirm__title">{CONFIRM_TITLE}</p>
                <p className="settings-confirm__text">
                  {getConfirmText(selected.currentCounts, selected.fileCounts)}
                </p>
                <div className="settings-actions">
                  <button
                    type="button"
                    className="button button--danger"
                    onClick={() => void handleRestoreConfirmed()}
                    disabled={isBusy}
                  >
                    {CONFIRM_YES}
                  </button>
                  <button
                    type="button"
                    className="button button--secondary"
                    onClick={() => setIsConfirming(false)}
                    disabled={isBusy}
                  >
                    {CONFIRM_NO}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export default RestoreSection

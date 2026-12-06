import { useState } from 'react'
import { getBackupFileName, serializeBackup } from '../../lib/backup/backupFormat'
import { createBackupFromDatabase } from '../../lib/backup/backupService'
import { downloadTextFile } from '../../lib/backup/downloadFile'
import { readLastBackupTime, saveLastBackupTime } from '../../lib/backup/lastBackup'
import SettingsNotice from './SettingsNotice'
import type { Notice } from './SettingsNotice'
import {
  BACKUP_DESCRIPTION,
  BACKUP_PRIVACY_NOTE,
  BACKUP_TITLE,
  DOWNLOAD_BUTTON,
  DOWNLOAD_BUTTON_WORKING,
  DOWNLOAD_ERROR_MESSAGE,
  LAST_BACKUP_NOTE,
  getDownloadStartedMessage,
  getLastBackupText,
} from './settingsMessages'

// The "Backup" card of the Settings screen (Phase 8.10).
//
// One button creates a backup file from the whole local database and starts
// its download. The card also shows when the last backup was downloaded.
function BackupSection() {
  // Time of the last backup, read once from localStorage when the card appears.
  const [lastBackup, setLastBackup] = useState<Date | null>(readLastBackupTime)
  const [isWorking, setIsWorking] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)

  // Runs when the user presses the download button.
  async function handleDownload() {
    setIsWorking(true)
    setNotice(null)
    try {
      // One "now" is used for the file content, the file name and the stored
      // time, so all three always agree.
      const now = new Date()
      const backup = await createBackupFromDatabase(now)
      const fileName = getBackupFileName(now)
      downloadTextFile(fileName, serializeBackup(backup))

      // Remember the time only after the download was started.
      const timeWasRecorded = saveLastBackupTime(now)
      if (timeWasRecorded) setLastBackup(now)

      setNotice({
        kind: 'success',
        text: getDownloadStartedMessage(
          backup.counts.customers,
          backup.counts.appointments,
          timeWasRecorded,
        ),
        fileName,
      })
    } catch (error) {
      console.error('MSM: creating the backup failed.', error)
      setNotice({ kind: 'error', text: DOWNLOAD_ERROR_MESSAGE })
    } finally {
      setIsWorking(false)
    }
  }

  return (
    <section className="settings-card" aria-labelledby="backup-title">
      <h2 id="backup-title" className="settings-card__title">
        {BACKUP_TITLE}
      </h2>
      <p className="settings-card__text">{BACKUP_DESCRIPTION}</p>

      <p className="settings-card__status">{getLastBackupText(lastBackup)}</p>
      <p className="settings-card__hint">{LAST_BACKUP_NOTE}</p>

      <button
        type="button"
        className="button button--primary settings-card__action"
        onClick={() => void handleDownload()}
        disabled={isWorking}
      >
        {isWorking ? DOWNLOAD_BUTTON_WORKING : DOWNLOAD_BUTTON}
      </button>

      {notice !== null && <SettingsNotice notice={notice} />}

      <p className="settings-card__warning">{BACKUP_PRIVACY_NOTE}</p>
    </section>
  )
}

export default BackupSection

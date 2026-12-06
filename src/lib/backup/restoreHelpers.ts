import { getBackupFileName } from './backupFormat'
import type { BackupFile } from './backupFormat'

// Small rules used by the restore screen. They are kept here, away from the
// screen, so that they can be tested without a browser.

// A real backup is small (text of a few thousand records). A file bigger than
// this is certainly not an MSM backup, and reading it would only freeze the page.
export const MAX_BACKUP_FILE_BYTES = 20 * 1024 * 1024

// True when the selected file is too large to be an MSM backup.
export function isBackupFileTooLarge(sizeInBytes: number): boolean {
  return sizeInBytes > MAX_BACKUP_FILE_BYTES
}

// A protective backup is needed only when the app currently holds some data.
// With an empty database there is nothing to lose, so the step is skipped.
export function needsProtectiveBackup(currentCounts: BackupFile['counts']): boolean {
  return currentCounts.customers + currentCounts.appointments > 0
}

// Name of the protective backup, such as "msm-before-restore-2026-11-29-2015.json".
// It differs from a normal backup name so the two are never mixed up.
export function getProtectiveBackupFileName(now: Date = new Date()): string {
  return getBackupFileName(now).replace('msm-backup-', 'msm-before-restore-')
}

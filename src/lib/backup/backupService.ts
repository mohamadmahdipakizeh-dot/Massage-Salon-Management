import { db } from '../db/database'
import { createBackupFile, parseBackup } from './backupFormat'
import type { BackupError, BackupFile } from './backupFormat'

// Database side of backup and restore (Phase 8.10).
//
// backupFormat.ts knows what a backup file looks like; this file moves data
// between that format and the Dexie database `msm-db`.

// ===== Creating a backup =====

// Reads ALL customers (soft-deleted ones too) and ALL appointments and puts
// them into a backup object. Both tables are read inside one read transaction,
// so the backup is a consistent snapshot even if the data changes while the
// read is running.
export async function createBackupFromDatabase(
  now: Date = new Date(),
): Promise<BackupFile> {
  return db.transaction('r', db.customers, db.appointments, async () => {
    const customers = await db.customers.toArray()
    const appointments = await db.appointments.toArray()
    return createBackupFile(customers, appointments, now)
  })
}

// ===== Restoring a backup =====

// Outcome of a restore. As elsewhere in the app, expected problems are returned
// as English codes (the screen shows the Persian message), not thrown.
export type RestoreResult =
  | { ok: true; counts: { customers: number; appointments: number } }
  // The file failed validation; the database was not touched.
  | { ok: false; reason: 'invalid_file'; error: BackupError }
  // The file was valid but writing failed; the old data was kept (see below).
  | { ok: false; reason: 'write_failed' }

// Replaces ALL current data with the content of a backup file.
//
// The text is validated again here, so this function can never write data that
// did not pass parseBackup, whatever the caller did before. The replacement is
// ONE transaction: clear both tables, then add the backup's records. If any
// step fails, the whole transaction is rolled back and the old data stays.
//
// The caller is responsible for the user-facing safety steps (confirmation and
// the protective backup of the current data) BEFORE calling this.
export async function restoreFromBackupText(text: string): Promise<RestoreResult> {
  const parsed = parseBackup(text)
  if (!parsed.ok) {
    return { ok: false, reason: 'invalid_file', error: parsed.error }
  }
  const { backup } = parsed

  try {
    await db.transaction('rw', db.customers, db.appointments, async () => {
      await db.customers.clear()
      await db.appointments.clear()
      // bulkAdd (not bulkPut): the tables are empty now, and an id collision
      // would mean a bug, so it must fail loudly instead of overwriting.
      await db.customers.bulkAdd(backup.customers)
      await db.appointments.bulkAdd(backup.appointments)
    })
  } catch (error) {
    console.error('MSM: restoring the backup failed, old data was kept.', error)
    return { ok: false, reason: 'write_failed' }
  }

  return { ok: true, counts: backup.counts }
}

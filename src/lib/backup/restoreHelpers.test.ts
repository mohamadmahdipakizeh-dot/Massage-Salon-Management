import { describe, expect, it } from 'vitest'
import {
  MAX_BACKUP_FILE_BYTES,
  getProtectiveBackupFileName,
  isBackupFileTooLarge,
  needsProtectiveBackup,
} from './restoreHelpers'

describe('isBackupFileTooLarge', () => {
  it('accepts a file up to the limit', () => {
    expect(isBackupFileTooLarge(0)).toBe(false)
    expect(isBackupFileTooLarge(MAX_BACKUP_FILE_BYTES)).toBe(false)
  })

  it('rejects a file over the limit', () => {
    expect(isBackupFileTooLarge(MAX_BACKUP_FILE_BYTES + 1)).toBe(true)
  })
})

describe('needsProtectiveBackup', () => {
  it('is not needed for an empty database', () => {
    expect(needsProtectiveBackup({ customers: 0, appointments: 0 })).toBe(false)
  })

  it('is needed when there is at least one record', () => {
    expect(needsProtectiveBackup({ customers: 1, appointments: 0 })).toBe(true)
    expect(needsProtectiveBackup({ customers: 0, appointments: 2 })).toBe(true)
  })
})

describe('getProtectiveBackupFileName', () => {
  it('has its own prefix and uses Tehran time', () => {
    expect(getProtectiveBackupFileName(new Date('2026-11-29T16:45:00Z'))).toBe(
      'msm-before-restore-2026-11-29-2015.json',
    )
  })
})

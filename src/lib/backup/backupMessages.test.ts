import { describe, expect, it } from 'vitest'
import type { BackupError, BackupErrorCode } from './backupFormat'
import { describeBackupError } from './backupMessages'

// Every code must produce a Persian text that is not empty.
const ALL_CODES: BackupErrorCode[] = [
  'not_json',
  'not_msm_backup',
  'unsupported_version',
  'invalid_structure',
  'count_mismatch',
  'invalid_customer',
  'invalid_appointment',
  'duplicate_customer_id',
  'duplicate_appointment_id',
  'unknown_customer',
]

describe('describeBackupError', () => {
  it.each(ALL_CODES)('gives a Persian message for %s', (code) => {
    const message = describeBackupError({ code, index: 0, field: 'name' })
    expect(message.length).toBeGreaterThan(0)
    expect(message).toMatch(/[؀-ۿ]/)
  })

  it('shows the record number in Persian digits, counting from 1', () => {
    const error: BackupError = { code: 'invalid_customer', index: 2, field: 'phone' }
    expect(describeBackupError(error)).toBe(
      'مشتری شمارهٔ ۳ فایل نامعتبر است (بخش: شماره تلفن).',
    )
  })

  it('leaves out the field when none is known', () => {
    expect(describeBackupError({ code: 'invalid_appointment', index: 0 })).toBe(
      'نوبت شمارهٔ ۱ فایل نامعتبر است.',
    )
  })

  it('shows an unknown field name as it is', () => {
    expect(describeBackupError({ code: 'invalid_structure', field: 'zzz' })).toBe(
      'ساختار فایل ناقص یا خراب است (بخش: zzz).',
    )
  })
})

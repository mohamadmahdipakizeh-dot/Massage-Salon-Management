import { describe, expect, it } from 'vitest'
import {
  NO_BACKUP_YET,
  formatCounts,
  getConfirmText,
  getDownloadStartedMessage,
  getInvalidFileMessage,
  getLastBackupText,
  getProtectiveDoneMessage,
  getRestoreDoneMessage,
} from './settingsMessages'

describe('formatCounts', () => {
  it('uses Persian digits', () => {
    expect(formatCounts({ customers: 12, appointments: 305 })).toBe('۱۲ مشتری و ۳۰۵ نوبت')
  })
})

describe('getLastBackupText', () => {
  it('says that no backup exists yet', () => {
    expect(getLastBackupText(null)).toBe(NO_BACKUP_YET)
  })

  it('shows the Tehran time of the last backup', () => {
    // 16:45 UTC is 20:15 in Tehran.
    const text = getLastBackupText(new Date('2026-11-29T16:45:00Z'))
    expect(text).toMatch(/^آخرین پشتیبان: /)
    expect(text).toMatch(/ساعت 20:15$/)
  })
})

describe('getDownloadStartedMessage', () => {
  it('shows the counts in Persian digits', () => {
    expect(getDownloadStartedMessage(12, 305, true)).toMatch(/۱۲ مشتری و ۳۰۵ نوبت/)
  })

  it('mentions it when the time could not be recorded', () => {
    expect(getDownloadStartedMessage(1, 1, false)).toMatch(/ثبت نشد/)
    expect(getDownloadStartedMessage(1, 1, true)).not.toMatch(/ثبت نشد/)
  })
})

describe('restore messages', () => {
  it('tells the user that nothing changed when the file is invalid', () => {
    const text = getInvalidFileMessage({ code: 'not_msm_backup' })
    expect(text).toMatch(/MSM نیست/)
    expect(text).toMatch(/هیچ اطلاعاتی تغییر نکرد\.$/)
  })

  it('names both sides of the replacement in the confirmation', () => {
    const text = getConfirmText(
      { customers: 2, appointments: 3 },
      { customers: 10, appointments: 20 },
    )
    expect(text).toMatch(/۲ مشتری و ۳ نوبت/)
    expect(text).toMatch(/۱۰ مشتری و ۲۰ نوبت/)
  })

  it('reports the restored counts', () => {
    expect(getRestoreDoneMessage({ customers: 1, appointments: 2 })).toMatch(/۱ مشتری و ۲ نوبت/)
    expect(getProtectiveDoneMessage({ customers: 4, appointments: 5 })).toMatch(/۴ مشتری و ۵ نوبت/)
  })
})

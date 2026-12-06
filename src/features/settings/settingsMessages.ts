import { describeBackupError } from '../../lib/backup/backupMessages'
import type { BackupError, BackupFile } from '../../lib/backup/backupFormat'
import { getTehranDateAndMinute } from '../../lib/backup/lastBackup'
import { formatTime, toPersianDigits } from '../../lib/time/format'
import { formatJalaliLongDate } from '../../lib/time/jalali'

// Persian texts of the Settings screen.

type Counts = BackupFile['counts']

export const SETTINGS_SUBTITLE = 'پشتیبان‌گیری و بازیابی اطلاعات'

// ===== Shared helpers =====

// "12 مشتری و 305 نوبت" with Persian digits.
export function formatCounts(counts: Counts): string {
  return `${toPersianDigits(counts.customers)} مشتری و ${toPersianDigits(counts.appointments)} نوبت`
}

// "یکشنبه ۸ آذر ۱۴۰۵، ساعت 20:15" in Asia/Tehran time.
export function formatMoment(moment: Date): string {
  const { date, minute } = getTehranDateAndMinute(moment)
  return `${formatJalaliLongDate(date)}، ساعت ${formatTime(minute)}`
}

// ===== Backup section =====

export const BACKUP_TITLE = 'پشتیبان‌گیری'
export const BACKUP_DESCRIPTION =
  'یک فایل از همهٔ مشتری‌ها و نوبت‌ها روی دستگاه شما ذخیره می‌شود. پیش از ثبت اطلاعات واقعی و بعد از آن به‌طور منظم پشتیبان بگیرید.'
export const BACKUP_PRIVACY_NOTE =
  'این فایل رمزنگاری نشده است و نام و شمارهٔ تلفن مشتری‌ها را دارد. آن را فقط در جای امن نگه دارید و برای دیگران نفرستید.'
export const DOWNLOAD_BUTTON = 'دانلود پشتیبان'
export const DOWNLOAD_BUTTON_WORKING = 'در حال آماده‌سازی…'
export const DOWNLOAD_ERROR_MESSAGE = 'ساخت پشتیبان انجام نشد. دوباره تلاش کنید.'
export const NO_BACKUP_YET = 'هنوز پشتیبانی گرفته نشده است.'
// The browser cannot tell the page that the file was really saved, and the
// time is stored only in this browser. The screen says so honestly.
export const LAST_BACKUP_NOTE =
  'این زمان فقط در همین مرورگر ثبت می‌شود و نشان می‌دهد دانلود شروع شده است؛ ذخیره شدن فایل را خودتان بررسی کنید.'

// "آخرین پشتیبان: ... ، ساعت 20:15", or the "no backup yet" text.
export function getLastBackupText(lastBackup: Date | null): string {
  if (lastBackup === null) return NO_BACKUP_YET
  return `آخرین پشتیبان: ${formatMoment(lastBackup)}`
}

// Message after the download was started.
export function getDownloadStartedMessage(
  customerCount: number,
  appointmentCount: number,
  timeWasRecorded: boolean,
): string {
  const counts = formatCounts({ customers: customerCount, appointments: appointmentCount })
  const base = `دانلود پشتیبان شروع شد (${counts}). فایل را در پوشهٔ دانلودهای مرورگر پیدا می‌کنید.`
  return timeWasRecorded
    ? base
    : `${base} زمان این پشتیبان در مرورگر ثبت نشد.`
}

// ===== Restore section =====

export const RESTORE_TITLE = 'بازیابی از فایل پشتیبان'
export const RESTORE_DESCRIPTION =
  'با انتخاب یک فایل پشتیبان، همهٔ اطلاعات فعلی برنامه با اطلاعات آن فایل جایگزین می‌شود. اطلاعات ادغام نمی‌شوند.'
export const CHOOSE_FILE_BUTTON = 'انتخاب فایل پشتیبان'
export const CHOOSE_OTHER_FILE_BUTTON = 'انتخاب فایل دیگر'
export const READING_FILE = 'در حال بررسی فایل…'

export const FILE_TOO_LARGE_MESSAGE =
  'این فایل برای یک پشتیبان MSM خیلی بزرگ است. فایل درست را انتخاب کنید. هیچ اطلاعاتی تغییر نکرد.'
export const FILE_READ_ERROR_MESSAGE =
  'خواندن فایل انجام نشد. هیچ اطلاعاتی تغییر نکرد.'

// Message for a file that failed the check. Nothing was changed.
export function getInvalidFileMessage(error: BackupError): string {
  return `${describeBackupError(error)} هیچ اطلاعاتی تغییر نکرد.`
}

export const FILE_IS_VALID = 'فایل معتبر است.'
export const FACT_CREATED_AT = 'زمان ساخت پشتیبان'
export const FACT_FILE_CONTENT = 'اطلاعات داخل فایل'
export const FACT_CURRENT_DATA = 'اطلاعات فعلی برنامه'

export const PROTECTIVE_TITLE = 'پشتیبان محافظ'
export const PROTECTIVE_TEXT =
  'پیش از جایگزینی، از اطلاعات فعلی یک پشتیبان بگیرید تا اگر فایل اشتباه بود بتوانید برگردید.'
export const PROTECTIVE_BUTTON = 'دانلود پشتیبان محافظ'
export const PROTECTIVE_ERROR_MESSAGE = 'ساخت پشتیبان محافظ انجام نشد. دوباره تلاش کنید.'
export const PROTECTIVE_NOT_NEEDED =
  'اطلاعات فعلی برنامه خالی است؛ نیازی به پشتیبان محافظ نیست.'
export const SAVED_CHECKBOX_LABEL = 'فایل پشتیبان محافظ را ذخیره کردم و جای امنی دارد'

export function getProtectiveDoneMessage(counts: Counts): string {
  return `پشتیبان محافظ دانلود شد (${formatCounts(counts)}).`
}

export const REPLACE_BUTTON = 'جایگزین کردن اطلاعات'
export const REPLACE_BUTTON_WORKING = 'در حال بازیابی…'
export const CANCEL_SELECTION_BUTTON = 'انصراف'

export const CONFIRM_TITLE = 'مطمئن هستید؟'
export const CONFIRM_YES = 'بله، جایگزین شود'
export const CONFIRM_NO = 'نه، برگرد'

export function getConfirmText(currentCounts: Counts, fileCounts: Counts): string {
  return `اطلاعات فعلی برنامه (${formatCounts(currentCounts)}) حذف و با اطلاعات فایل (${formatCounts(fileCounts)}) جایگزین می‌شود. این کار را نمی‌توان در برنامه برگرداند.`
}

export function getRestoreDoneMessage(counts: Counts): string {
  return `بازیابی انجام شد (${formatCounts(counts)}). برای دیدن اطلاعات به صفحه‌های مشتریان و نوبت‌ها بروید.`
}

export const RESTORE_FAILED_MESSAGE =
  'بازیابی انجام نشد و اطلاعات قبلی بدون تغییر ماند.'

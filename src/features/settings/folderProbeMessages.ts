import type { FolderPermission, FolderTestStepId } from '../../lib/backup/folderAccess'

// Persian texts of the temporary "backup folder test" card in Settings
// (Phase 8.16). The card exists only to find out what this device can do.

export const PROBE_TITLE = 'آزمایش پوشهٔ پشتیبان (موقت)'

export const PROBE_DESCRIPTION =
  'این کارت فقط برای این است که بفهمیم روی دستگاه تو، برنامه می‌تواند خودکار در یک پوشهٔ بیرون از مرورگر فایل بنویسد یا نه. فایل‌های آزمایشی اطلاعات مشتری ندارند و آخر آزمایش پاک می‌شوند. این کارت بعد از آزمایش حذف می‌شود.'

export const PROBE_STEPS_TO_FOLLOW =
  'مراحل: ۱) «انتخاب پوشه» را بزن و یک پوشه انتخاب کن (مثلاً یک پوشهٔ جدید به اسم MSM-Backup). ۲) نتیجهٔ آزمایش را ببین. ۳) برنامه را کامل ببند (از لیست برنامه‌های اخیر هم پاک کن)، دوباره باز کن و «بررسی پوشهٔ ذخیره‌شده» را بزن. ۴) وضعیت اجازه و نتیجه را برای من بنویس.'

export const PROBE_MODE_INSTALLED = 'حالت اجرا: برنامهٔ نصب‌شده'
export const PROBE_MODE_BROWSER = 'حالت اجرا: داخل مرورگر (نه نصب‌شده)'
export const PROBE_PICKER_YES = 'انتخاب پوشه در این مرورگر: پشتیبانی می‌شود'
export const PROBE_PICKER_NO =
  'انتخاب پوشه در این مرورگر: پشتیبانی نمی‌شود، پس پشتیبان خودکار در پوشه روی این دستگاه ممکن نیست.'
export const PROBE_BROWSER_LABEL = 'مرورگر:'

export const PROBE_PICK_BUTTON = 'انتخاب پوشه و شروع آزمایش'
export const PROBE_PICK_BUTTON_WORKING = 'در حال آزمایش...'
export const PROBE_CHECK_BUTTON = 'بررسی پوشهٔ ذخیره‌شده'
export const PROBE_REQUEST_BUTTON = 'درخواست اجازه و آزمایش دوباره'
export const PROBE_FORGET_BUTTON = 'فراموش‌کردن پوشه'

export const PROBE_STORED_FOLDER = 'پوشهٔ ذخیره‌شده:'
export const PROBE_PERMISSION_LABEL = 'وضعیت اجازه:'

export const PROBE_PICK_CANCELLED = 'انتخاب پوشه لغو شد.'
export const PROBE_NO_STORED_FOLDER = 'هنوز پوشه‌ای ذخیره نشده است.'
export const PROBE_ALL_OK =
  'آزمایش موفق بود: نوشتن، خواندن، بازنویسی و حذف فایل در این پوشه کار می‌کند.'
export const PROBE_SOME_FAILED =
  'آزمایش در یک مرحله شکست خورد. نتیجه را (با متن خطا) برای من بنویس.'
export const PROBE_FORGOTTEN = 'پوشهٔ ذخیره‌شده فراموش شد.'

export function getPickFailedText(reason: 'unsupported' | 'failed', detail?: string): string {
  if (reason === 'unsupported') return PROBE_PICKER_NO
  return `انتخاب پوشه ممکن نشد${detail ? ` (${detail})` : ''}.`
}

const STEP_LABELS: Record<FolderTestStepId, string> = {
  write: 'ساختن فایل جدید',
  read: 'خواندن فایل',
  overwrite: 'بازنویسی فایل (جایگزینی کامل محتوا)',
  second_file: 'ساختن فایل دوم',
  remove: 'پاک‌کردن فایل‌ها',
}

export function getStepLabel(id: FolderTestStepId): string {
  return STEP_LABELS[id]
}

export function getPermissionText(permission: FolderPermission): string {
  switch (permission) {
    case 'granted':
      return 'اجازه داده شده (بدون پرسیدن دوباره)'
    case 'prompt':
      return 'مرورگر باید دوباره اجازه را بپرسد'
    case 'denied':
      return 'اجازه رد شده است'
    case 'unsupported':
      return 'این مرورگر وضعیت اجازه را نمی‌دهد'
  }
}

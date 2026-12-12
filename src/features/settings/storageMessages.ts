// Persian texts of the "persistent storage" card in Settings (Phase 8.14a).
import type { PersistentStorageStatus } from '../../lib/pwa/persistentStorage'

// The card shows "checking" until the browser has answered.
export type StorageViewState = PersistentStorageStatus | 'checking'

export const STORAGE_TITLE = 'ذخیره‌سازی پایدار'

export const STORAGE_DESCRIPTION =
  'اطلاعات برنامه فقط روی همین دستگاه و در مرورگر ذخیره می‌شود. مرورگر ممکن است در کمبود فضا آن را خودکار پاک کند. با ذخیره‌سازی پایدار از مرورگر می‌خواهیم این کار را نکند.'

// Always shown: this feature is not a backup and not a guarantee.
export const STORAGE_LIMITS_NOTE =
  'این ویژگی جایگزین پشتیبان‌گیری نیست و جلوی پاک‌کردن دستی اطلاعات سایت را نمی‌گیرد. پذیرفتن درخواست هم به تصمیم مرورگر بستگی دارد.'

export const STORAGE_REQUEST_BUTTON = 'درخواست ذخیره‌سازی پایدار'
export const STORAGE_REQUEST_BUTTON_WORKING = 'در حال درخواست...'

// Shown after the user pressed the button and the browser still said no.
export const STORAGE_REFUSED_HINT =
  'مرورگر درخواست را نپذیرفت. ممکن است پس از نصب برنامه یا استفادهٔ بیشتر پذیرفته شود. تا آن زمان پشتیبان‌گیری منظم مهم‌تر است.'

// The one-line status for each state.
export function getStorageStatusText(state: StorageViewState): string {
  switch (state) {
    case 'checking':
      return 'در حال بررسی...'
    case 'persisted':
      return 'وضعیت: فعال است؛ مرورگر قول داده اطلاعات را خودکار پاک نکند.'
    case 'not_persisted':
      return 'وضعیت: فعال نیست؛ مرورگر در کمبود فضا ممکن است اطلاعات را پاک کند.'
    case 'unsupported':
      return 'وضعیت: این مرورگر از ذخیره‌سازی پایدار پشتیبانی نمی‌کند.'
  }
}

import { toPersianDigits } from '../time/format'
import type { BackupError, BackupErrorCode } from './backupFormat'

// Persian texts for the backup and restore screens. backupFormat.ts only
// reports English codes; this file turns them into messages for the user.

// Names of the fields that can be reported as invalid, as the user knows them.
const FIELD_LABELS: Record<string, string> = {
  id: 'شناسه',
  name: 'نام',
  phone: 'شماره تلفن',
  createdAt: 'زمان ساخت',
  updatedAt: 'زمان آخرین ویرایش',
  deletedAt: 'زمان حذف',
  customerId: 'مشتری',
  date: 'تاریخ',
  startMinute: 'ساعت شروع',
  durationMinutes: 'مدت نوبت',
  massageType: 'نوع ماساژ',
  notes: 'توضیحات',
  lastHistoryEdit: 'ویرایش از تاریخچه',
  status: 'وضعیت',
  paymentStatus: 'وضعیت پرداخت',
  amountToman: 'مبلغ',
  reminderMinutes: 'یادآوری',
  customers: 'فهرست مشتری‌ها',
  appointments: 'فهرست نوبت‌ها',
  counts: 'تعداد رکوردها',
}

// Returns the Persian name of a field; an unknown name is shown as it is.
function fieldLabel(field: string): string {
  return FIELD_LABELS[field] ?? field
}

// " (بخش: نام)" when a field is known, otherwise nothing.
function fieldSuffix(error: BackupError): string {
  return error.field === undefined ? '' : ` (بخش: ${fieldLabel(error.field)})`
}

// 1-based record number in Persian digits (the file lists start at 0 in code,
// but people count from 1).
function recordNumber(error: BackupError): string {
  return toPersianDigits((error.index ?? 0) + 1)
}

// One message for every error code. The Record type makes TypeScript report an
// error here if a new code is added and forgotten.
const MESSAGE_BUILDERS: Record<BackupErrorCode, (error: BackupError) => string> = {
  not_json: () => 'محتوای این فایل قابل خواندن نیست. فایل پشتیبان MSM را انتخاب کنید.',
  not_msm_backup: () => 'این فایل، فایل پشتیبان MSM نیست.',
  unsupported_version: () =>
    'این فایل با نسخهٔ دیگری از MSM ساخته شده و این نسخهٔ برنامه آن را نمی‌شناسد.',
  invalid_structure: (error) => `ساختار فایل ناقص یا خراب است${fieldSuffix(error)}.`,
  count_mismatch: () =>
    'تعداد رکوردهای فایل با اطلاعات داخل آن نمی‌خواند. احتمالاً فایل ناقص است یا دستکاری شده است.',
  invalid_customer: (error) =>
    `مشتری شمارهٔ ${recordNumber(error)} فایل نامعتبر است${fieldSuffix(error)}.`,
  invalid_appointment: (error) =>
    `نوبت شمارهٔ ${recordNumber(error)} فایل نامعتبر است${fieldSuffix(error)}.`,
  duplicate_customer_id: (error) =>
    `شناسهٔ مشتری شمارهٔ ${recordNumber(error)} با مشتری دیگری در فایل تکراری است.`,
  duplicate_appointment_id: (error) =>
    `شناسهٔ نوبت شمارهٔ ${recordNumber(error)} با نوبت دیگری در فایل تکراری است.`,
  unknown_customer: (error) =>
    `نوبت شمارهٔ ${recordNumber(error)} به مشتری‌ای اشاره می‌کند که در فایل وجود ندارد.`,
}

// Persian message for a rejected backup file.
export function describeBackupError(error: BackupError): string {
  return MESSAGE_BUILDERS[error.code](error)
}

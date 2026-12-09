import { describe, expect, it } from 'vitest'
import {
  formatEditMoment,
  getEditReasonErrorMessage,
  getLastEditText,
  getPaymentChangeTitle,
  getStatusChangeTitle,
} from './editReasonMessages'
import { PAYMENT_LABELS, STATUS_LABELS } from './appointmentMessages'

describe('getEditReasonErrorMessage', () => {
  it('has a Persian message for every code', () => {
    expect(getEditReasonErrorMessage('edit_reason_required')).toBe('دلیل تغییر را بنویسید.')
    expect(getEditReasonErrorMessage('edit_reason_too_short')).toContain('۳')
    expect(getEditReasonErrorMessage('edit_reason_too_long')).toContain('۲۰۰')
  })
})

describe('change titles', () => {
  it('name the new status or payment', () => {
    expect(getStatusChangeTitle('cancelled')).toBe(
      `تغییر وضعیت نوبت به «${STATUS_LABELS.cancelled}»`,
    )
    expect(getPaymentChangeTitle('paid')).toBe(
      `تغییر وضعیت پرداخت به «${PAYMENT_LABELS.paid}»`,
    )
  })
})

describe('formatEditMoment / getLastEditText', () => {
  // 16:45 UTC is 20:15 in Tehran.
  const at = new Date('2026-12-06T16:45:00Z').getTime()

  it('writes the Tehran time', () => {
    expect(formatEditMoment(at)).toMatch(/ساعت 20:15$/)
  })

  it('shows the time and the reason', () => {
    const text = getLastEditText({ at, reason: 'مبلغ اشتباه بود' })
    expect(text).toMatch(/^آخرین ویرایش: /)
    expect(text).toMatch(/ساعت 20:15 — دلیل: مبلغ اشتباه بود$/)
  })
})

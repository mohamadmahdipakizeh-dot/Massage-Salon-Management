import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/database'
import type { Appointment, Customer } from '../db/types'
import {
  changeStatusFromHistory,
  setPaymentFromHistory,
  updateDetailsFromHistory,
} from './historyEdit'

// ===== Sample data =====

const NOW = new Date('2026-12-06T16:45:00Z')

function makeCustomer(): Customer {
  return {
    id: 'c1',
    name: 'علی رضایی',
    phone: '09123456789',
    createdAt: 1000,
    updatedAt: 2000,
    deletedAt: null,
  }
}

function makeAppointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 'a1',
    customerId: 'c1',
    date: '2026-12-01',
    startMinute: 600,
    durationMinutes: 60,
    status: 'reserved',
    paymentStatus: 'unpaid',
    amountToman: 0,
    reminderMinutes: 30,
    createdAt: 3000,
    updatedAt: 4000,
    ...overrides,
  }
}

async function readAppointment(id: string): Promise<Appointment | undefined> {
  return db.appointments.get(id)
}

// Every test starts with one customer and one past appointment.
beforeEach(async () => {
  await db.customers.clear()
  await db.appointments.clear()
  await db.customers.add(makeCustomer())
  await db.appointments.add(makeAppointment())
})

// ===== The reason is mandatory =====

describe('history edits need a reason', () => {
  it('refuses a missing reason and changes nothing', async () => {
    const result = await changeStatusFromHistory('a1', 'completed', '   ', NOW)
    expect(result).toEqual({ ok: false, error: 'edit_reason_required' })
    expect((await readAppointment('a1'))?.status).toBe('reserved')
  })

  it('refuses a too short reason', async () => {
    const result = await setPaymentFromHistory('a1', 'paid', 'ab', NOW)
    expect(result).toEqual({ ok: false, error: 'edit_reason_too_short' })
    expect((await readAppointment('a1'))?.paymentStatus).toBe('unpaid')
  })
})

// ===== Changes with a reason =====

describe('history edits with a reason', () => {
  it('changes the status and stores the note', async () => {
    const result = await changeStatusFromHistory('a1', 'completed', ' فراموش شده بود ثبت شود ', NOW)
    expect(result.ok).toBe(true)

    const saved = await readAppointment('a1')
    expect(saved?.status).toBe('completed')
    expect(saved?.lastHistoryEdit).toEqual({ at: NOW.getTime(), reason: 'فراموش شده بود ثبت شود' })
  })

  it('returns the appointment together with the note', async () => {
    const result = await setPaymentFromHistory('a1', 'paid', 'پرداخت نقدی', NOW)
    expect(result.ok).toBe(true)
    if (result.ok && 'appointment' in result) {
      expect(result.appointment.paymentStatus).toBe('paid')
      expect(result.appointment.lastHistoryEdit?.reason).toBe('پرداخت نقدی')
    }
  })

  it('saves edited details and stores the note', async () => {
    const result = await updateDetailsFromHistory(
      'a1',
      {
        date: '2026-12-01',
        startMinute: 600,
        durationMinutes: 60,
        massageType: 'سوئدی',
        notes: 'اصلاح شد',
        amountToman: 1500000,
        reminderMinutes: 30,
      },
      'مبلغ اشتباه ثبت شده بود',
      NOW,
    )
    expect(result.ok).toBe(true)

    const saved = await readAppointment('a1')
    expect(saved?.amountToman).toBe(1500000)
    expect(saved?.lastHistoryEdit?.reason).toBe('مبلغ اشتباه ثبت شده بود')
  })

  it('the newest edit replaces the previous note', async () => {
    await setPaymentFromHistory('a1', 'paid', 'دلیل اول', NOW)
    await changeStatusFromHistory('a1', 'completed', 'دلیل دوم', new Date('2026-12-07T10:00:00Z'))

    const saved = await readAppointment('a1')
    expect(saved?.lastHistoryEdit).toEqual({
      at: new Date('2026-12-07T10:00:00Z').getTime(),
      reason: 'دلیل دوم',
    })
  })
})

// ===== Cases where no note is written =====

describe('history edits that must not leave a note', () => {
  it('a change that changes nothing is not noted', async () => {
    // The appointment is already unpaid.
    const result = await setPaymentFromHistory('a1', 'unpaid', 'بدون تغییر', NOW)
    expect(result.ok).toBe(true)
    expect((await readAppointment('a1'))?.lastHistoryEdit).toBeUndefined()
  })

  it('a refused change is returned as it is and nothing is stored', async () => {
    // Another reserved appointment now holds the same time, and the one being
    // restored from "cancelled" would collide with it.
    await db.appointments.add(makeAppointment({ id: 'a2', status: 'cancelled' }))
    const result = await changeStatusFromHistory('a2', 'reserved', 'اشتباه لغو شده بود', NOW)

    expect(result.ok).toBe(false)
    const saved = await readAppointment('a2')
    expect(saved?.status).toBe('cancelled')
    expect(saved?.lastHistoryEdit).toBeUndefined()
  })

  it('an unknown appointment is reported, not noted', async () => {
    const result = await changeStatusFromHistory('missing', 'completed', 'دلیل', NOW)
    expect(result.ok).toBe(false)
  })
})

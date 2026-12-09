import { describe, expect, it } from 'vitest'
import type { Appointment } from '../db/types'
import { hasSameContent } from './appointmentContent'

function makeAppointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 'a1',
    customerId: 'c1',
    date: '2026-11-29',
    startMinute: 600,
    durationMinutes: 60,
    status: 'reserved',
    paymentStatus: 'unpaid',
    amountToman: 0,
    reminderMinutes: 30,
    createdAt: 1000,
    updatedAt: 2000,
    ...overrides,
  }
}

describe('hasSameContent', () => {
  it('ignores updatedAt and the edit note', () => {
    const before = makeAppointment()
    const after = makeAppointment({
      updatedAt: 9999,
      lastHistoryEdit: { at: 5, reason: 'تست' },
    })
    expect(hasSameContent(before, after)).toBe(true)
  })

  it.each(['date', 'startMinute', 'durationMinutes', 'status', 'paymentStatus', 'amountToman', 'reminderMinutes', 'massageType', 'notes'])(
    'notices a change of %s',
    (field) => {
      const changes: Record<string, Partial<Appointment>> = {
        date: { date: '2026-11-30' },
        startMinute: { startMinute: 601 },
        durationMinutes: { durationMinutes: 61 },
        status: { status: 'completed' },
        paymentStatus: { paymentStatus: 'paid' },
        amountToman: { amountToman: 1 },
        reminderMinutes: { reminderMinutes: null },
        massageType: { massageType: 'سوئدی' },
        notes: { notes: 'یادداشت' },
      }
      expect(hasSameContent(makeAppointment(), makeAppointment(changes[field]))).toBe(false)
    },
  )
})

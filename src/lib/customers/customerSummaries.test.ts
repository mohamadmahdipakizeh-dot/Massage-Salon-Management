import { describe, expect, it } from 'vitest'
import type { Appointment } from '../db/types'
import {
  countUpcomingReservedAppointments,
  EMPTY_CUSTOMER_SUMMARY,
  summarizeAppointmentsByCustomer,
} from './customerSummaries'

const TODAY = '2026-11-05'

// Builds an appointment with only the fields these tests care about.
function appointment(overrides: Partial<Appointment>): Appointment {
  return {
    id: crypto.randomUUID(),
    customerId: 'c1',
    date: TODAY,
    startMinute: 600,
    durationMinutes: 60,
    status: 'reserved',
    paymentStatus: 'unpaid',
    amountToman: 0,
    reminderMinutes: 30,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  }
}

describe('summarizeAppointmentsByCustomer', () => {
  it('returns an empty map for no appointments', () => {
    expect(summarizeAppointmentsByCustomer([], TODAY).size).toBe(0)
  })

  it('counts appointments per customer', () => {
    const map = summarizeAppointmentsByCustomer(
      [
        appointment({ customerId: 'c1', date: '2026-10-01', status: 'completed' }),
        appointment({ customerId: 'c1', date: '2026-10-02', status: 'completed' }),
        appointment({ customerId: 'c2', date: '2026-10-03', status: 'completed' }),
      ],
      TODAY,
    )
    expect(map.get('c1')?.appointmentCount).toBe(2)
    expect(map.get('c2')?.appointmentCount).toBe(1)
    expect(map.get('c3')).toBeUndefined()
  })

  it('does not count cancelled appointments', () => {
    const map = summarizeAppointmentsByCustomer(
      [
        appointment({ date: '2026-10-01', status: 'cancelled' }),
        appointment({ date: '2026-10-02', status: 'completed' }),
      ],
      TODAY,
    )
    expect(map.get('c1')).toEqual({
      appointmentCount: 1,
      lastAppointmentDate: '2026-10-02',
    })
  })

  it('leaves out a customer who only has cancelled appointments', () => {
    const map = summarizeAppointmentsByCustomer(
      [appointment({ status: 'cancelled' })],
      TODAY,
    )
    expect(map.has('c1')).toBe(false)
  })

  it('counts no-show appointments and uses them for the last date', () => {
    const map = summarizeAppointmentsByCustomer(
      [appointment({ date: '2026-10-20', status: 'no_show' })],
      TODAY,
    )
    expect(map.get('c1')).toEqual({
      appointmentCount: 1,
      lastAppointmentDate: '2026-10-20',
    })
  })

  it('uses the latest date that is today or earlier, whatever the input order', () => {
    const map = summarizeAppointmentsByCustomer(
      [
        appointment({ date: '2026-09-01', status: 'completed' }),
        appointment({ date: '2026-10-15', status: 'completed' }),
        appointment({ date: '2026-08-01', status: 'completed' }),
      ],
      TODAY,
    )
    expect(map.get('c1')?.lastAppointmentDate).toBe('2026-10-15')
  })

  it('counts a future appointment but does not use it as the last date', () => {
    const map = summarizeAppointmentsByCustomer(
      [
        appointment({ date: '2026-10-15', status: 'completed' }),
        appointment({ date: '2026-12-01', status: 'reserved' }),
      ],
      TODAY,
    )
    expect(map.get('c1')).toEqual({
      appointmentCount: 2,
      lastAppointmentDate: '2026-10-15',
    })
  })

  it('has no last date when every appointment is in the future', () => {
    const map = summarizeAppointmentsByCustomer(
      [appointment({ date: '2026-12-01', status: 'reserved' })],
      TODAY,
    )
    expect(map.get('c1')).toEqual({
      appointmentCount: 1,
      lastAppointmentDate: null,
    })
  })

  it('treats an appointment dated today as the last one', () => {
    const map = summarizeAppointmentsByCustomer(
      [appointment({ date: TODAY, status: 'reserved' })],
      TODAY,
    )
    expect(map.get('c1')?.lastAppointmentDate).toBe(TODAY)
  })

  it('does not change the input list', () => {
    const list = [
      appointment({ date: '2026-10-02' }),
      appointment({ date: '2026-10-01' }),
    ]
    const copy = [...list]
    summarizeAppointmentsByCustomer(list, TODAY)
    expect(list).toEqual(copy)
  })
})

describe('EMPTY_CUSTOMER_SUMMARY', () => {
  it('is zero appointments and no date', () => {
    expect(EMPTY_CUSTOMER_SUMMARY).toEqual({
      appointmentCount: 0,
      lastAppointmentDate: null,
    })
  })
})

describe('countUpcomingReservedAppointments', () => {
  it('counts reserved appointments dated today or later', () => {
    const count = countUpcomingReservedAppointments(
      [
        appointment({ date: '2026-11-04', status: 'reserved' }),
        appointment({ date: TODAY, status: 'reserved' }),
        appointment({ date: '2026-11-06', status: 'reserved' }),
        appointment({ date: '2027-01-01', status: 'reserved' }),
      ],
      TODAY,
    )
    expect(count).toBe(3)
  })

  it('ignores other statuses', () => {
    const count = countUpcomingReservedAppointments(
      [
        appointment({ date: '2026-12-01', status: 'completed' }),
        appointment({ date: '2026-12-01', status: 'cancelled' }),
        appointment({ date: '2026-12-01', status: 'no_show' }),
      ],
      TODAY,
    )
    expect(count).toBe(0)
  })

  it('returns 0 for no appointments', () => {
    expect(countUpcomingReservedAppointments([], TODAY)).toBe(0)
  })
})
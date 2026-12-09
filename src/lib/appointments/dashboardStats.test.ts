import { describe, expect, it } from 'vitest'
import type { Appointment } from '../db/types'
import {
  computeTodayStats,
  findNextAppointment,
  sumUnpaidToman,
} from './dashboardStats'

function makeAppointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 'a1',
    customerId: 'c1',
    date: '2026-12-09',
    startMinute: 600,
    durationMinutes: 60,
    status: 'reserved',
    paymentStatus: 'unpaid',
    amountToman: 0,
    reminderMinutes: 30,
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  }
}

describe('findNextAppointment', () => {
  it('returns null when there are no appointments', () => {
    expect(findNextAppointment([], 600)).toBeNull()
  })

  it('picks the earliest reserved appointment that has not started', () => {
    const list = [
      makeAppointment({ id: 'late', startMinute: 900 }),
      makeAppointment({ id: 'soon', startMinute: 700 }),
      makeAppointment({ id: 'past', startMinute: 300 }),
    ]
    expect(findNextAppointment(list, 600)?.id).toBe('soon')
  })

  it('counts an appointment that starts exactly now', () => {
    const list = [makeAppointment({ id: 'now', startMinute: 600 })]
    expect(findNextAppointment(list, 600)?.id).toBe('now')
    expect(findNextAppointment(list, 601)).toBeNull()
  })

  it('ignores completed, cancelled and no-show appointments', () => {
    const list = [
      makeAppointment({ id: 'a', startMinute: 700, status: 'completed' }),
      makeAppointment({ id: 'b', startMinute: 710, status: 'cancelled' }),
      makeAppointment({ id: 'c', startMinute: 720, status: 'no_show' }),
    ]
    expect(findNextAppointment(list, 600)).toBeNull()
  })

  it('breaks a tie by creation time', () => {
    const list = [
      makeAppointment({ id: 'second', startMinute: 700, createdAt: 2000 }),
      makeAppointment({ id: 'first', startMinute: 700, createdAt: 1000 }),
    ]
    expect(findNextAppointment(list, 600)?.id).toBe('first')
  })
})

describe('computeTodayStats', () => {
  it('is all zero for an empty day', () => {
    expect(computeTodayStats([], 600)).toEqual({
      todayCount: 0,
      remainingCount: 0,
      todayRevenueToman: 0,
      nextAppointment: null,
    })
  })

  it('counts reserved + completed as today, and reserved as remaining', () => {
    const list = [
      makeAppointment({ id: 'a', status: 'reserved' }),
      makeAppointment({ id: 'b', status: 'reserved' }),
      makeAppointment({ id: 'c', status: 'completed' }),
      makeAppointment({ id: 'd', status: 'cancelled' }),
      makeAppointment({ id: 'e', status: 'no_show' }),
    ]
    const stats = computeTodayStats(list, 0)
    expect(stats.todayCount).toBe(3)
    expect(stats.remainingCount).toBe(2)
  })

  it('counts only completed AND paid appointments as revenue', () => {
    const list = [
      makeAppointment({ id: 'a', status: 'completed', paymentStatus: 'paid', amountToman: 500000 }),
      makeAppointment({ id: 'b', status: 'completed', paymentStatus: 'paid', amountToman: 250000 }),
      makeAppointment({ id: 'c', status: 'completed', paymentStatus: 'unpaid', amountToman: 900000 }),
      // A deposit on a reserved appointment is not revenue yet.
      makeAppointment({ id: 'd', status: 'reserved', paymentStatus: 'paid', amountToman: 100000 }),
      makeAppointment({ id: 'e', status: 'cancelled', paymentStatus: 'paid', amountToman: 700000 }),
    ]
    expect(computeTodayStats(list, 0).todayRevenueToman).toBe(750000)
  })

  it('includes the next appointment', () => {
    const list = [makeAppointment({ id: 'next', startMinute: 800 })]
    expect(computeTodayStats(list, 700).nextAppointment?.id).toBe('next')
  })
})

describe('sumUnpaidToman', () => {
  it('is 0 for no appointments', () => {
    expect(sumUnpaidToman([])).toBe(0)
  })

  it('adds only completed appointments that are unpaid', () => {
    const list = [
      makeAppointment({ id: 'a', status: 'completed', paymentStatus: 'unpaid', amountToman: 300000 }),
      makeAppointment({ id: 'b', status: 'completed', paymentStatus: 'unpaid', amountToman: 200000, date: '2026-11-01' }),
      makeAppointment({ id: 'c', status: 'completed', paymentStatus: 'paid', amountToman: 999999 }),
      makeAppointment({ id: 'd', status: 'reserved', paymentStatus: 'unpaid', amountToman: 888888 }),
      makeAppointment({ id: 'e', status: 'cancelled', paymentStatus: 'unpaid', amountToman: 777777 }),
      makeAppointment({ id: 'f', status: 'no_show', paymentStatus: 'unpaid', amountToman: 666666 }),
    ]
    expect(sumUnpaidToman(list)).toBe(500000)
  })
})

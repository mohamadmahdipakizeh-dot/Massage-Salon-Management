import { describe, expect, it } from 'vitest'
import type { Appointment } from '../db/types'
import { getPeriodOf } from './reportPeriods'
import { buildDailyRows, summarizeReport } from './reportStats'

function makeAppointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 'a1',
    customerId: 'c1',
    date: '2026-12-09',
    startMinute: 600,
    durationMinutes: 60,
    status: 'completed',
    paymentStatus: 'paid',
    amountToman: 0,
    reminderMinutes: 30,
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  }
}

describe('summarizeReport', () => {
  it('is all zero for no appointments', () => {
    expect(summarizeReport([])).toEqual({
      revenueToman: 0,
      unpaidToman: 0,
      completedCount: 0,
      cancelledCount: 0,
      noShowCount: 0,
    })
  })

  it('counts revenue only for completed AND paid appointments', () => {
    const summary = summarizeReport([
      makeAppointment({ id: 'a', paymentStatus: 'paid', amountToman: 500000 }),
      makeAppointment({ id: 'b', paymentStatus: 'paid', amountToman: 250000 }),
      // A deposit on a reserved appointment is not revenue.
      makeAppointment({ id: 'c', status: 'reserved', paymentStatus: 'paid', amountToman: 100000 }),
      // Cancelled, even if paid, is not revenue.
      makeAppointment({ id: 'd', status: 'cancelled', paymentStatus: 'paid', amountToman: 700000 }),
    ])
    expect(summary.revenueToman).toBe(750000)
  })

  it('keeps the unpaid money separate from revenue', () => {
    const summary = summarizeReport([
      makeAppointment({ id: 'a', paymentStatus: 'unpaid', amountToman: 300000 }),
      makeAppointment({ id: 'b', paymentStatus: 'unpaid', amountToman: 200000 }),
      makeAppointment({ id: 'c', status: 'reserved', paymentStatus: 'unpaid', amountToman: 999999 }),
      makeAppointment({ id: 'd', status: 'no_show', paymentStatus: 'unpaid', amountToman: 888888 }),
    ])
    expect(summary.unpaidToman).toBe(500000)
    expect(summary.revenueToman).toBe(0)
  })

  it('counts completed, cancelled and no-show appointments', () => {
    const summary = summarizeReport([
      makeAppointment({ id: 'a', status: 'completed' }),
      makeAppointment({ id: 'b', status: 'completed', paymentStatus: 'unpaid' }),
      makeAppointment({ id: 'c', status: 'cancelled' }),
      makeAppointment({ id: 'd', status: 'cancelled' }),
      makeAppointment({ id: 'e', status: 'cancelled' }),
      makeAppointment({ id: 'f', status: 'no_show' }),
      makeAppointment({ id: 'g', status: 'reserved' }),
    ])
    expect(summary.completedCount).toBe(2)
    expect(summary.cancelledCount).toBe(3)
    expect(summary.noShowCount).toBe(1)
  })
})

describe('buildDailyRows', () => {
  const week = getPeriodOf('week', '2026-12-09') // 5 Dec - 11 Dec

  it('has one row for every day of the period, with zeros for empty days', () => {
    const rows = buildDailyRows([], week)
    expect(rows.map((row) => row.date)).toEqual([
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
    ])
    expect(rows.every((row) => row.completedCount === 0 && row.revenueToman === 0)).toBe(true)
  })

  it('adds the completed appointments to their start day', () => {
    const rows = buildDailyRows(
      [
        makeAppointment({ id: 'a', date: '2026-12-06', paymentStatus: 'paid', amountToman: 400000 }),
        makeAppointment({ id: 'b', date: '2026-12-06', paymentStatus: 'unpaid', amountToman: 150000 }),
        makeAppointment({ id: 'c', date: '2026-12-09', paymentStatus: 'paid', amountToman: 600000 }),
      ],
      week,
    )
    expect(rows[1]).toEqual({
      date: '2026-12-06',
      completedCount: 2,
      revenueToman: 400000,
      unpaidToman: 150000,
    })
    expect(rows[4]).toMatchObject({ date: '2026-12-09', completedCount: 1, revenueToman: 600000 })
  })

  it('ignores appointments that are not completed or are outside the period', () => {
    const rows = buildDailyRows(
      [
        makeAppointment({ id: 'a', date: '2026-12-06', status: 'reserved', amountToman: 100 }),
        makeAppointment({ id: 'b', date: '2026-12-06', status: 'cancelled', amountToman: 100 }),
        makeAppointment({ id: 'c', date: '2026-12-20', amountToman: 100 }),
      ],
      week,
    )
    expect(rows.every((row) => row.completedCount === 0)).toBe(true)
  })

  it('totals of the rows equal the summary', () => {
    const list = [
      makeAppointment({ id: 'a', date: '2026-12-06', paymentStatus: 'paid', amountToman: 400000 }),
      makeAppointment({ id: 'b', date: '2026-12-08', paymentStatus: 'unpaid', amountToman: 150000 }),
      makeAppointment({ id: 'c', date: '2026-12-09', paymentStatus: 'paid', amountToman: 600000 }),
    ]
    const rows = buildDailyRows(list, week)
    const summary = summarizeReport(list)
    expect(rows.reduce((sum, row) => sum + row.revenueToman, 0)).toBe(summary.revenueToman)
    expect(rows.reduce((sum, row) => sum + row.unpaidToman, 0)).toBe(summary.unpaidToman)
    expect(rows.reduce((sum, row) => sum + row.completedCount, 0)).toBe(summary.completedCount)
  })
})

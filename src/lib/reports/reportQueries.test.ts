import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/database'
import type { Appointment } from '../db/types'
import { getPeriodOf } from './reportPeriods'
import { loadReport } from './reportQueries'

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

beforeEach(async () => {
  await db.appointments.clear()
})

describe('loadReport', () => {
  it('is all zero when there is no data', async () => {
    const report = await loadReport(getPeriodOf('week', '2026-12-09'))
    expect(report.summary.revenueToman).toBe(0)
    expect(report.summary.completedCount).toBe(0)
    expect(report.dailyRows).toHaveLength(7)
  })

  it('reads only the appointments inside the period, both ends included', async () => {
    await db.appointments.bulkAdd([
      makeAppointment({ id: 'before', date: '2026-12-04', amountToman: 1 }),
      makeAppointment({ id: 'first', date: '2026-12-05', amountToman: 10 }),
      makeAppointment({ id: 'middle', date: '2026-12-08', amountToman: 100 }),
      makeAppointment({ id: 'last', date: '2026-12-11', amountToman: 1000 }),
      makeAppointment({ id: 'after', date: '2026-12-12', amountToman: 10000 }),
    ])

    const report = await loadReport(getPeriodOf('week', '2026-12-09'))
    expect(report.summary.revenueToman).toBe(1110)
    expect(report.summary.completedCount).toBe(3)
  })

  it('summary and daily rows agree', async () => {
    await db.appointments.bulkAdd([
      makeAppointment({ id: 'a', date: '2026-12-06', paymentStatus: 'paid', amountToman: 400000 }),
      makeAppointment({ id: 'b', date: '2026-12-07', paymentStatus: 'unpaid', amountToman: 150000 }),
      makeAppointment({ id: 'c', date: '2026-12-07', status: 'cancelled' }),
      makeAppointment({ id: 'd', date: '2026-12-10', status: 'no_show' }),
    ])

    const report = await loadReport(getPeriodOf('week', '2026-12-09'))
    expect(report.summary).toEqual({
      revenueToman: 400000,
      unpaidToman: 150000,
      completedCount: 2,
      cancelledCount: 1,
      noShowCount: 1,
    })
    const totalRevenue = report.dailyRows.reduce((sum, row) => sum + row.revenueToman, 0)
    expect(totalRevenue).toBe(report.summary.revenueToman)
  })

  it('works for a whole Jalali month', async () => {
    await db.appointments.bulkAdd([
      makeAppointment({ id: 'in1', date: '2026-11-22', amountToman: 5 }),
      makeAppointment({ id: 'in2', date: '2026-12-21', amountToman: 7 }),
      makeAppointment({ id: 'out', date: '2026-12-22', amountToman: 100 }),
    ])
    const report = await loadReport(getPeriodOf('month', '2026-12-09'))
    expect(report.summary.revenueToman).toBe(12)
    expect(report.dailyRows).toHaveLength(30)
  })
})

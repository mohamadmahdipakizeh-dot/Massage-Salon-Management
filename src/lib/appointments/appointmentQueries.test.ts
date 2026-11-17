// The first import must be 'fake-indexeddb/auto' (see
// appointmentService.test.ts): it installs an in-memory IndexedDB before
// Dexie is loaded.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createCustomer } from '../customers/customersService'
import { db } from '../db/database'
import type { Appointment } from '../db/types'
import { loadAppointmentsOverview } from './appointmentQueries'
import { createAppointment } from './appointmentService'
import type { NewAppointmentInput } from './appointmentService'

// "Today" is passed in, so these tests do not depend on the real clock.
const TODAY = '2026-11-10'
const MONTH_START = '2026-10-23'
const MONTH_END = '2026-11-21'

let customerId = ''

beforeEach(async () => {
  await db.appointments.clear()
  await db.customers.clear()
  const created = await createCustomer({ name: 'علی', phone: '09123456789' })
  if (!created.ok) {
    throw new Error('Test setup failed: could not create the customer')
  }
  customerId = created.customer.id
})

async function book(
  overrides: Partial<NewAppointmentInput> = {},
): Promise<Appointment> {
  const result = await createAppointment({
    customerId,
    date: TODAY,
    startMinute: 600,
    durationMinutes: 30,
    amountToman: 0,
    ...overrides,
  })
  if (!result.ok) {
    throw new Error(`Test setup failed: ${JSON.stringify(result)}`)
  }
  return result.appointment
}

function load(selectedDate: string) {
  return loadAppointmentsOverview({
    selectedDate,
    monthStart: MONTH_START,
    monthEnd: MONTH_END,
    today: TODAY,
  })
}

describe('loadAppointmentsOverview', () => {
  it('returns empty results for an empty database', async () => {
    const overview = await load(TODAY)
    expect(overview.dayItems).toEqual([])
    expect(overview.todaySummary).toEqual({
      total: 0,
      reserved: 0,
      completed: 0,
      cancelled: 0,
      noShow: 0,
    })
    expect(overview.datesWithAppointments.size).toBe(0)
  })

  it('lists the appointments of the selected date, earliest first, with their customers', async () => {
    await book({ startMinute: 900 })
    await book({ startMinute: 540 })
    await book({ startMinute: 720 })

    const overview = await load(TODAY)
    expect(overview.dayItems.map((item) => item.appointment.startMinute)).toEqual([
      540, 720, 900,
    ])
    expect(overview.dayItems[0]?.customer?.name).toBe('علی')
  })

  it('includes cancelled and no-show appointments in the day list', async () => {
    await book({ startMinute: 540, status: 'cancelled' })
    await book({ startMinute: 600, status: 'no_show' })
    await book({ startMinute: 660 })

    const overview = await load(TODAY)
    expect(overview.dayItems.map((item) => item.appointment.status)).toEqual([
      'cancelled',
      'no_show',
      'reserved',
    ])
  })

  it('still finds the customer after the customer was deleted', async () => {
    await book({ status: 'completed' })
    await db.customers.update(customerId, { deletedAt: Date.now() })

    const overview = await load(TODAY)
    expect(overview.dayItems[0]?.customer?.name).toBe('علی')
  })

  it('shows an appointment only on the day it starts', async () => {
    // 23:30 on the day before, running 2 hours past midnight into TODAY.
    await book({ date: '2026-11-09', startMinute: 1410, durationMinutes: 120 })

    const selectedToday = await load(TODAY)
    expect(selectedToday.dayItems).toEqual([])

    const selectedYesterday = await load('2026-11-09')
    expect(selectedYesterday.dayItems.length).toBe(1)
  })

  it('always counts the summary for today, not for the selected date', async () => {
    await book({ startMinute: 540 })
    await book({ startMinute: 600, status: 'completed' })
    await book({ startMinute: 660, status: 'cancelled' })
    await book({ date: '2026-11-12', startMinute: 540 })

    const selectedOtherDay = await load('2026-11-12')
    expect(selectedOtherDay.dayItems.length).toBe(1)
    expect(selectedOtherDay.todaySummary).toEqual({
      total: 2,
      reserved: 1,
      completed: 1,
      cancelled: 1,
      noShow: 0,
    })

    const selectedToday = await load(TODAY)
    expect(selectedToday.todaySummary).toEqual(selectedOtherDay.todaySummary)
  })

  it('marks the days of the shown month that have reserved or completed appointments', async () => {
    await book({ date: '2026-10-23', startMinute: 540 }) // first day of the month
    await book({ date: '2026-11-21', startMinute: 540, status: 'completed' }) // last day
    await book({ date: '2026-11-15', startMinute: 540, status: 'cancelled' }) // no dot
    await book({ date: '2026-10-22', startMinute: 540 }) // before the month
    await book({ date: '2026-11-22', startMinute: 540 }) // after the month

    const overview = await load(TODAY)
    expect([...overview.datesWithAppointments].sort()).toEqual([
      '2026-10-23',
      '2026-11-21',
    ])
  })
})

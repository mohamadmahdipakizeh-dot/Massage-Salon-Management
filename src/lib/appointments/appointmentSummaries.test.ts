import { describe, expect, it } from 'vitest'
import { getDatesWithAppointments, summarizeDay } from './appointmentSummaries'

describe('summarizeDay', () => {
  it('returns zeros for an empty day', () => {
    expect(summarizeDay([])).toEqual({
      total: 0,
      reserved: 0,
      completed: 0,
      cancelled: 0,
      noShow: 0,
    })
  })

  it('counts each status and the total of appointments that occupy time', () => {
    const summary = summarizeDay([
      { status: 'reserved' },
      { status: 'reserved' },
      { status: 'reserved' },
      { status: 'completed' },
      { status: 'completed' },
      { status: 'cancelled' },
      { status: 'no_show' },
    ])
    expect(summary).toEqual({
      total: 5, // 3 reserved + 2 completed
      reserved: 3,
      completed: 2,
      cancelled: 1,
      noShow: 1,
    })
  })

  it('does not count cancelled or no-show appointments in the total', () => {
    expect(
      summarizeDay([{ status: 'cancelled' }, { status: 'no_show' }]).total,
    ).toBe(0)
  })
})

describe('getDatesWithAppointments', () => {
  it('returns each date that has a reserved or completed appointment once', () => {
    const dates = getDatesWithAppointments([
      { date: '2026-11-10', status: 'reserved' },
      { date: '2026-11-10', status: 'completed' },
      { date: '2026-11-12', status: 'reserved' },
    ])
    expect([...dates].sort()).toEqual(['2026-11-10', '2026-11-12'])
  })

  it('ignores days that only have cancelled or no-show appointments', () => {
    const dates = getDatesWithAppointments([
      { date: '2026-11-10', status: 'cancelled' },
      { date: '2026-11-11', status: 'no_show' },
      { date: '2026-11-11', status: 'reserved' },
    ])
    expect([...dates]).toEqual(['2026-11-11'])
  })

  it('returns an empty set for no appointments', () => {
    expect(getDatesWithAppointments([]).size).toBe(0)
  })
})

import { describe, expect, it } from 'vitest'
import type { Appointment, Customer } from '../db/types'
import type { DayAppointmentItem } from './appointmentQueries'
import { HISTORY_PAGE_SIZE, filterHistory } from './historySearch'

function makeItem(
  id: string,
  date: string,
  customer: Customer | undefined,
): DayAppointmentItem {
  const appointment: Appointment = {
    id,
    customerId: customer?.id ?? 'ghost',
    date,
    startMinute: 600,
    durationMinutes: 60,
    status: 'completed',
    paymentStatus: 'paid',
    amountToman: 0,
    reminderMinutes: 30,
    createdAt: 1,
    updatedAt: 1,
  }
  return { appointment, customer }
}

const ali: Customer = {
  id: 'c1',
  name: 'علی رضایی',
  phone: '09121112233',
  createdAt: 1,
  updatedAt: 1,
  deletedAt: null,
}
const maryam: Customer = {
  id: 'c2',
  name: 'مريم احمدی', // written with an Arabic yeh on purpose
  phone: '09354445566',
  createdAt: 1,
  updatedAt: 1,
  deletedAt: 5,
}

const ITEMS: DayAppointmentItem[] = [
  makeItem('a1', '2026-12-05', ali),
  makeItem('a2', '2026-12-05', maryam),
  makeItem('a3', '2026-11-20', ali),
  makeItem('a4', '2026-11-10', undefined),
]

function ids(items: DayAppointmentItem[]): string[] {
  return items.map((item) => item.appointment.id)
}

describe('HISTORY_PAGE_SIZE', () => {
  it('is 30 (approved)', () => {
    expect(HISTORY_PAGE_SIZE).toBe(30)
  })
})

describe('filterHistory', () => {
  it('returns everything, in the same order, without text', () => {
    expect(ids(filterHistory(ITEMS, ''))).toEqual(['a1', 'a2', 'a3', 'a4'])
    expect(ids(filterHistory(ITEMS, '   '))).toEqual(['a1', 'a2', 'a3', 'a4'])
  })

  it('finds a customer by part of the name', () => {
    expect(ids(filterHistory(ITEMS, 'رضایی'))).toEqual(['a1', 'a3'])
  })

  it('ignores Arabic/Persian letter variants', () => {
    expect(ids(filterHistory(ITEMS, 'مریم'))).toEqual(['a2'])
  })

  it('finds a customer by phone, typed with Persian digits too', () => {
    expect(ids(filterHistory(ITEMS, '0935'))).toEqual(['a2'])
    expect(ids(filterHistory(ITEMS, '۰۹۳۵'))).toEqual(['a2'])
  })

  it('keeps appointments of deleted customers searchable', () => {
    expect(ids(filterHistory(ITEMS, 'احمدی'))).toEqual(['a2'])
  })

  it('returns nothing when no customer matches', () => {
    expect(ids(filterHistory(ITEMS, 'نامی که وجود ندارد'))).toEqual([])
  })

  it('an appointment without a customer record shows only when no text is typed', () => {
    expect(ids(filterHistory(ITEMS, ''))).toContain('a4')
    expect(ids(filterHistory(ITEMS, 'علی'))).not.toContain('a4')
  })

  it('does not change the list it receives', () => {
    const copy = [...ITEMS]
    filterHistory(ITEMS, 'علی')
    expect(ITEMS).toEqual(copy)
  })
})

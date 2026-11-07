import { describe, expect, it } from 'vitest'
import type { Customer } from '../../lib/db/types'
import {
  cleanCustomerInput,
  customerMatchesQuery,
  findPossibleDuplicates,
  normalizeTextForSearch,
  sortCustomersByName,
} from './customersLogic'

// Builds a customer with default values; tests set only what matters.
function makeCustomer(
  id: string,
  name: string,
  phone: string,
  deletedAt: number | null = null,
): Customer {
  return { id, name, phone, createdAt: 0, updatedAt: 0, deletedAt }
}

describe('cleanCustomerInput', () => {
  it('trims the name, collapses spaces and normalizes the phone', () => {
    expect(
      cleanCustomerInput({ name: '  علی   رضایی ', phone: '۰۹۱۲ ۳۴۵-۶۷۸۹' }),
    ).toEqual({
      ok: true,
      value: { name: 'علی رضایی', phone: '09123456789' },
    })
  })

  it('removes direction marks from the name but keeps the zero-width non-joiner', () => {
    const result = cleanCustomerInput({
      name: '\u200Fمی\u200Cخواهم\u200E',
      phone: '09123456789',
    })
    expect(result).toEqual({
      ok: true,
      value: { name: 'می\u200Cخواهم', phone: '09123456789' },
    })
  })

  it('requires a name', () => {
    const expected = { ok: false, error: 'name_required' }
    expect(cleanCustomerInput({ name: '', phone: '09123456789' })).toEqual(expected)
    expect(cleanCustomerInput({ name: '   ', phone: '09123456789' })).toEqual(expected)
    expect(cleanCustomerInput({ name: '\u200F\u200E', phone: '09123456789' })).toEqual(expected)
  })

  it('reports the name error first when both fields are wrong', () => {
    expect(cleanCustomerInput({ name: '', phone: '' })).toEqual({
      ok: false,
      error: 'name_required',
    })
  })

  it('requires a phone with at least one digit', () => {
    const expected = { ok: false, error: 'phone_required' }
    expect(cleanCustomerInput({ name: 'Ali', phone: '' })).toEqual(expected)
    expect(cleanCustomerInput({ name: 'Ali', phone: 'abc' })).toEqual(expected)
  })

  it('rejects a phone that is not an 11-digit number starting with 0', () => {
    const expected = { ok: false, error: 'phone_invalid' }
    // Too short, no leading 0, too long, 11 digits but no leading 0, and
    // an international form with "+98".
    for (const phone of ['1234', '9123456789', '091234567890', '12345678901', '+989123456789']) {
      expect(cleanCustomerInput({ name: 'Ali', phone })).toEqual(expected)
    }
  })

  it('accepts a mobile number and a landline number with area code', () => {
    expect(cleanCustomerInput({ name: 'Ali', phone: '09123456789' }).ok).toBe(true)
    expect(cleanCustomerInput({ name: 'Ali', phone: '021-1234 5678' })).toEqual({
      ok: true,
      value: { name: 'Ali', phone: '02112345678' },
    })
  })
})

describe('normalizeTextForSearch', () => {
  it('unifies Arabic yeh and kaf with the Persian letters', () => {
    // "علي" and "كريم" typed with Arabic letters.
    expect(normalizeTextForSearch('علي')).toBe('علی')
    expect(normalizeTextForSearch('كريم')).toBe('کریم')
  })

  it('ignores joiners, diacritics, case and extra spaces', () => {
    expect(normalizeTextForSearch('می\u200Cخواهم')).toBe('میخواهم')
    expect(normalizeTextForSearch('عَلی')).toBe('علی')
    expect(normalizeTextForSearch('  ALI   Reza ')).toBe('ali reza')
  })
})

describe('customerMatchesQuery', () => {
  const customer = makeCustomer('1', 'علی رضایی', '09123456789')

  it('matches everyone when the query is empty', () => {
    expect(customerMatchesQuery(customer, '')).toBe(true)
    expect(customerMatchesQuery(customer, '   ')).toBe(true)
  })

  it('matches a part of the name, ignoring Arabic letter variants', () => {
    expect(customerMatchesQuery(customer, 'رضا')).toBe(true)
    expect(customerMatchesQuery(customer, 'علي')).toBe(true)
    expect(customerMatchesQuery(makeCustomer('2', 'Sara Karimi', '0912'), 'karimi')).toBe(true)
  })

  it('matches a part of the phone typed with Persian digits', () => {
    expect(customerMatchesQuery(customer, '۰۹۱۲')).toBe(true)
    expect(customerMatchesQuery(customer, '345-67')).toBe(true)
  })

  it('does not match unrelated text, and letters never match every phone', () => {
    expect(customerMatchesQuery(customer, 'مریم')).toBe(false)
    expect(customerMatchesQuery(customer, '09350')).toBe(false)
    expect(customerMatchesQuery(makeCustomer('3', 'Sara', '09123456789'), 'xyz')).toBe(false)
  })
})

describe('findPossibleDuplicates', () => {
  const customers = [
    makeCustomer('1', 'علی رضایی', '09123456789'),
    makeCustomer('2', 'Sara Karimi', '09350000000'),
    makeCustomer('3', 'مریم', '09360000000', 123),
  ]

  it('finds a customer with the same phone number', () => {
    const matches = findPossibleDuplicates({ name: 'کس دیگر', phone: '09123456789' }, customers)
    expect(matches).toEqual([
      { customer: customers[0], matchesPhone: true, matchesName: false },
    ])
  })

  it('finds a customer with the same name, ignoring case', () => {
    const matches = findPossibleDuplicates({ name: 'sara KARIMI', phone: '09999999999' }, customers)
    expect(matches).toEqual([
      { customer: customers[1], matchesPhone: false, matchesName: true },
    ])
  })

  it('reports both flags when name and phone match', () => {
    const matches = findPossibleDuplicates({ name: 'علي رضايي', phone: '09123456789' }, customers)
    expect(matches).toEqual([
      { customer: customers[0], matchesPhone: true, matchesName: true },
    ])
  })

  it('ignores deleted customers and the customer being edited', () => {
    // 'مریم' is deleted, so her matching phone is not reported.
    expect(findPossibleDuplicates({ name: 'مریم', phone: '09360000000' }, customers)).toEqual([])
    // Editing customer 1 must not report customer 1 itself.
    expect(findPossibleDuplicates({ name: 'علی رضایی', phone: '09123456789' }, customers, '1')).toEqual([])
  })

  it('returns an empty list when nothing matches', () => {
    expect(findPossibleDuplicates({ name: 'Nobody', phone: '09000000000' }, customers)).toEqual([])
  })
})

describe('sortCustomersByName', () => {
  it('sorts by name without changing the original array', () => {
    const original = [
      makeCustomer('1', 'Bita', '11111'),
      makeCustomer('2', 'Ali', '22222'),
      makeCustomer('3', 'Cyrus', '33333'),
    ]
    const sorted = sortCustomersByName(original)

    expect(sorted.map((customer) => customer.name)).toEqual(['Ali', 'Bita', 'Cyrus'])
    expect(original.map((customer) => customer.name)).toEqual(['Bita', 'Ali', 'Cyrus'])
  })

  it('orders customers with the same name by id', () => {
    const sorted = sortCustomersByName([
      makeCustomer('b', 'Ali', '11111'),
      makeCustomer('a', 'Ali', '22222'),
    ])
    expect(sorted.map((customer) => customer.id)).toEqual(['a', 'b'])
  })
})
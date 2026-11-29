import { describe, expect, it } from 'vitest'
import { checkAmountInput, formatToman } from './appointmentMoney'

describe('formatToman', () => {
  it('writes zero', () => {
    expect(formatToman(0)).toBe('0 تومان')
  })

  it('writes a small amount without separators', () => {
    expect(formatToman(950)).toBe('950 تومان')
  })

  it('adds thousands separators', () => {
    expect(formatToman(1500000)).toBe('1,500,000 تومان')
  })

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'throws for %s',
    (amount: number) => {
      expect(() => formatToman(amount)).toThrow(RangeError)
    },
  )
})

describe('checkAmountInput', () => {
  it('reads plain digits', () => {
    expect(checkAmountInput('150000')).toEqual({ ok: true, value: 150000 })
  })

  it('accepts zero', () => {
    expect(checkAmountInput('0')).toEqual({ ok: true, value: 0 })
  })

  it('accepts Persian digits and ignores separators and spaces', () => {
    expect(checkAmountInput('۱٬۵۰۰٬۰۰۰')).toEqual({ ok: true, value: 1500000 })
    expect(checkAmountInput('1,500,000')).toEqual({ ok: true, value: 1500000 })
    expect(checkAmountInput(' ۱،۵۰۰ ')).toEqual({ ok: true, value: 1500 })
  })

  it('requires a value', () => {
    expect(checkAmountInput('')).toEqual({ ok: false, error: 'amount_required' })
    expect(checkAmountInput('  ,  ')).toEqual({ ok: false, error: 'amount_required' })
  })

  it.each(['-5', '+5', '12.5', '1e3', 'abc', '12 تومان', '1234567890123'])(
    'rejects "%s"',
    (text: string) => {
      expect(checkAmountInput(text)).toEqual({ ok: false, error: 'amount_invalid' })
    },
  )

  it('accepts the largest allowed amount', () => {
    expect(checkAmountInput('999999999999')).toEqual({
      ok: true,
      value: 999999999999,
    })
  })
})

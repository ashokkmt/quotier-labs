import { describe, expect, it } from 'vitest'
import { price, minorUnits, decimal, money } from './pricing'

describe('quotation amounts', () => {
  it('matches the two crane quotations', () => {
    expect(price('2171000', '18')).toEqual({
      NetAmount: 217100000,
      GSTRateBps: 1800,
      GSTAmount: 39078000,
      GrandTotal: 256178000,
    })
    expect(price('2451000', '18')?.GrandTotal).toBe(289218000)
  })
  it('distinguishes total only from zero tax and rounds half a paise up', () => {
    expect(price('12.34', null)?.GSTAmount).toBeNull()
    expect(price('12.34', '0')?.GSTAmount).toBe(0)
    expect(price('0.01', '50')?.GrandTotal).toBe(2)
    expect(money(9007199254740990)).toBe('₹9,00,71,99,25,47,409.90')
    expect(decimal(101)).toBe('1.01')
  })
  it('rejects partial or unsafe prices', () => {
    for (const input of ['', '-1', '1e5', '0.001', '12.3.4', '90071992547409.92'])
      expect(minorUnits(input)).toBeNull()
    expect(price('1', '100.01')).toBeNull()
    expect(price('1', '')).toBeNull()
    expect(price('90071992547409.91', '1')).toBeNull()
  })
})

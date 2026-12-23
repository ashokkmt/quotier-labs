import { it, expect } from 'vitest'
import prices from '../../../../internal/domain/calculation/testdata/prices.json'
import { calculateAdvisoryTotals } from './lineItemCalculation'

it.each(prices)('matches Go totals for $rate', (row) => {
  const result = calculateAdvisoryTotals([{ ...row, id: 'item', description: 'Service' }])
  expect(result.tax).toBe(row.tax)
  expect(result.grand).toBe(row.grand)
})

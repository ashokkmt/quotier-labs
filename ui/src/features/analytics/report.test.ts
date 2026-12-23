import { describe, it, expect } from 'vitest'
import {
  Status,
  type ReportRow,
} from '../../../bindings/quotierlabs/internal/domain/quotation/models'
import { followUps, months, inPeriod, performanceBy, previous, summarize, trend } from './report'
import { money } from '../quotations/pricing'

const rows: ReportRow[] = [
  Status.StatusSent,
  Status.StatusAccepted,
  Status.StatusRejected,
  Status.StatusDraft,
  Status.StatusCancelled,
].map((Status, i) => ({
  ID: String(i),
  Status,
  CustomerID: String(i % 2),
  CustomerName: 'Example',
  Number: 'QT' + i,
  IssueDate: i === 0 ? '2023-12-31' : '2024-02-29',
  GrandTotal: (i + 1) * 10000,
  Subject: 'Hire',
  Category: i === 0 ? '  ' : i === 1 ? ' Steel ' : null,
  FollowUpDate: i === 0 ? '2024-02-28' : '2024-02-29',
}))
describe('quotation reports', () => {
  it('counts all statuses, excluding drafts and cancellations from quoted amounts', () => {
    expect(summarize(rows)).toEqual({
      quoted: 60000n,
      accepted: 20000n,
      pending: 10000n,
      count: 3,
      average: 20000n,
      acceptance: 0.5,
      rejection: 0.5,
      counts: { DRAFT: 1, SENT: 1, ACCEPTED: 1, REJECTED: 1, CANCELLED: 1 },
    })
  })
  it('distinguishes no decisions from a 0% acceptance rate', () => {
    expect(summarize([])).toMatchObject({
      average: null,
      quoted: 0n,
      acceptance: null,
      rejection: null,
    })
    expect(summarize([rows[0]]).acceptance).toBeNull()
    expect(summarize([rows[2]])).toMatchObject({ acceptance: 0, rejection: 1 })
  })
  it('handles inclusive calendar boundaries and fills empty months', () => {
    const period = months('2024-02-29', 3)
    expect(period).toEqual({ start: '2023-12-01', end: '2024-02-29' })
    expect(previous(months('2024-03-30', 1), 1)).toEqual({ start: '2024-02-01', end: '2024-02-29' })
    expect(previous({ start: '2024-03-01', end: '2024-03-02' })).toEqual({
      start: '2024-02-28',
      end: '2024-02-29',
    })
    expect(inPeriod(rows, { start: '2023-12-31', end: '2023-12-31' })).toEqual([rows[0]])
    expect(trend(rows, period, false).map((p) => p.quoted)).toEqual([10000n, 0n, 50000n])
    expect(trend(rows, period, true).map((p) => p.quoted)).toEqual([10000n, 50000n])
  })
  it('uses customer IDs, ranks by accepted amount and combines blank categories', () => {
    expect(performanceBy(rows, 'customer').map((c) => c.id)).toEqual(['1', '0'])
    expect(performanceBy(rows, 'category').map((c) => [c.name, c.quoted])).toEqual([
      ['Steel', 20000n],
      ['Uncategorized', 40000n],
    ])
  })
  it('limits follow-ups to open records and includes today', () => {
    expect(followUps(rows, '2024-02-29')).toEqual({ overdue: [rows[0]], upcoming: [rows[3]] })
  })
  it('preserves paise above the safe integer limit and rounds half up', () => {
    const amount = { ...rows[0], GrandTotal: Number.MAX_SAFE_INTEGER }
    const totals = summarize([amount, { ...amount, GrandTotal: 2 }])
    expect(totals.average).toBe(4503599627370497n)
    expect(money(totals.quoted)).toBe('₹9,00,71,99,25,47,409.93')
  })
})

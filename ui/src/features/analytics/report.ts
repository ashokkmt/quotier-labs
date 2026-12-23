import {
  Status,
  type ReportRow,
} from '../../../bindings/quotierlabs/internal/domain/quotation/models'
export type { ReportRow }
export type Period = { start: string; end: string }
export function today() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
function day(date: string, delta: number) {
  return new Date(Date.parse(date) + delta * 86400000).toISOString().slice(0, 10)
}
export function previous({ start, end }: Period, calendarMonths?: number) {
  if (calendarMonths) return { start: month(start, -calendarMonths), end: day(start, -1) }
  const days = (Date.parse(end) - Date.parse(start)) / 86400000 + 1
  return { start: day(start, -days), end: day(start, -1) }
}
function month(date: string, offset: number) {
  const first = new Date(date.slice(0, 7) + '-01')
  first.setUTCMonth(first.getUTCMonth() + offset)
  return first.toISOString().slice(0, 10)
}
export function months(date: string, n: number) {
  return { start: month(date, 1 - n), end: day(month(date, 1), -1) }
}
export function inPeriod(rows: ReportRow[], range: Period) {
  return rows.filter((q) => q.IssueDate >= range.start && q.IssueDate <= range.end)
}
export function summarize(rows: ReportRow[]) {
  let quoted = 0n,
    accepted = 0n,
    pending = 0n
  const counts = { DRAFT: 0, SENT: 0, ACCEPTED: 0, REJECTED: 0, CANCELLED: 0 }
  for (const q of rows) {
    if (!q.Status) continue
    counts[q.Status]++
    if (q.Status === Status.StatusDraft || q.Status === Status.StatusCancelled) continue
    const amount = BigInt(q.GrandTotal)
    quoted += amount
    if (q.Status === Status.StatusSent) pending += amount
    if (q.Status === Status.StatusAccepted) accepted += amount
  }
  const decisions = counts.ACCEPTED + counts.REJECTED
  const count = decisions + counts.SENT
  return {
    counts,
    count,
    quoted,
    accepted,
    pending,
    average: count ? (quoted + BigInt(Math.floor(count / 2))) / BigInt(count) : null,
    acceptance: decisions ? counts.ACCEPTED / decisions : null,
    rejection: decisions ? counts.REJECTED / decisions : null,
  }
}
export type Summary = ReturnType<typeof summarize>
function group(rows: ReportRow[], key: (q: ReportRow) => string) {
  const groups = new Map<string, ReportRow[]>()
  for (const q of rows) {
    const id = key(q)
    const list = groups.get(id)
    if (list) list.push(q)
    else groups.set(id, [q])
  }
  return groups
}
export function performanceBy(rows: ReportRow[], by: 'customer' | 'category') {
  const groups = group(rows, (q) =>
    by === 'customer' ? q.CustomerID : q.Category?.trim() || 'Uncategorized',
  )
  return Array.from(groups, ([id, list]) => ({
    id,
    name: by === 'customer' ? list[0].CustomerName : id,
    ...summarize(list),
  }))
    .filter((item) => item.count > 0)
    .sort(
      (a, b) =>
        Number(b.accepted - a.accepted) ||
        Number(b.quoted - a.quoted) ||
        a.name.localeCompare(b.name),
    )
}
export function trend(rows: ReportRow[], period: Period, yearly: boolean) {
  const length = yearly ? 4 : 7
  const groups = group(inPeriod(rows, period), (q) => q.IssueDate.slice(0, length))
  const points = []
  let date = period.start.slice(0, length) + (yearly ? '-01-01' : '-01')
  while (date <= period.end) {
    const key = date.slice(0, length)
    points.push({ key, ...summarize(groups.get(key) ?? []) })
    if (key === period.end.slice(0, length)) break
    date = month(date, yearly ? 12 : 1)
  }
  return points
}
export function followUps(rows: ReportRow[], date: string) {
  const open = rows
    .filter(
      (q): q is ReportRow & { FollowUpDate: string } =>
        !!q.FollowUpDate && (q.Status === Status.StatusDraft || q.Status === Status.StatusSent),
    )
    .sort((a, b) => a.FollowUpDate.localeCompare(b.FollowUpDate))
  return {
    overdue: open.filter((q) => q.FollowUpDate < date),
    upcoming: open.filter((q) => q.FollowUpDate >= date),
  }
}

export function rate(value: number | null) {
  return value === null
    ? '—'
    : value.toLocaleString('en-IN', { style: 'percent', maximumFractionDigits: 1 })
}

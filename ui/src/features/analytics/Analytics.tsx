import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select'
import { calendarDate, money } from '../quotations/pricing'
import {
  rate,
  months,
  inPeriod,
  previous,
  summarize,
  performanceBy,
  today,
  type Period,
  type ReportRow,
} from './report'
import { Metrics, Report, Trend } from './ReportPanels'

function dates(period: Period) {
  return calendarDate(period.start) + ' – ' + calendarDate(period.end)
}
const presets = [
  ['1', 'This month'],
  ['12', 'Last 12 months'],
  ['60', 'Last 5 years'],
  ['custom', 'Custom dates'],
]
export function Analytics() {
  const [preset, setPreset] = useState('12')
  const [period, setPeriod] = useState(() => months(today(), 12))
  const [custom, setCustom] = useState(period)
  const compare = previous(period, preset === 'custom' ? undefined : Number(preset))
  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading">Analytics</h1>
          <p>Quotation performance by issue date</p>
        </div>
        <div className="w-48">
          <Select
            value={preset}
            onValueChange={(choice) => {
              setPreset(choice)
              if (choice === 'custom') setCustom(period)
              else setPeriod(months(today(), Number(choice)))
            }}
          >
            <SelectTrigger aria-label="Reporting period">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {presets.map(([key, title]) => (
                <SelectItem key={key} value={key}>
                  {title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {preset === 'custom' && (
        <form
          className="flex flex-wrap items-end gap-3 p-4 border bg-card"
          onSubmit={(e) => {
            e.preventDefault()
            setPeriod(custom)
          }}
        >
          <label className="grid gap-1 font-medium">
            From
            <Input
              required
              type="date"
              min="1900-01-01"
              max="9999-12-31"
              value={custom.start}
              onChange={(e) => setCustom({ ...custom, start: e.target.value })}
            />
          </label>
          <label className="grid gap-1 font-medium">
            To
            <Input
              required
              type="date"
              min={custom.start}
              max="9999-12-31"
              value={custom.end}
              onChange={(e) => setCustom({ ...custom, end: e.target.value })}
            />
          </label>
          <Button className="h-[42px]">Apply dates</Button>
          {custom.start && custom.end && custom.start > custom.end && (
            <p role="alert" className="text-destructive">
              End date must be on or after the start date.
            </p>
          )}
        </form>
      )}
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <strong>{dates(period)}</strong>
        <span className="text-muted-foreground">Previous · {dates(compare)}</span>
      </div>
      <Report>{(rows) => <Analysis rows={rows} period={period} compare={compare} />}</Report>
    </div>
  )
}
function Analysis({
  rows,
  period,
  compare,
}: {
  rows: ReportRow[]
  period: Period
  compare: Period
}) {
  const selected = useMemo(() => inPeriod(rows, period), [rows, period])
  const customers = useMemo(() => performanceBy(selected, 'customer'), [selected])
  const categories = useMemo(() => performanceBy(selected, 'category'), [selected])
  const [group, setGroup] = useState('Customer')
  const leaders = customers.filter((c) => c.accepted > 0n).slice(0, 5)
  const summary = summarize(selected)
  return (
    <>
      <Metrics summary={summary} prior={summarize(inPeriod(rows, compare))} />
      {!summary.count && (
        <p role="status" className="text-muted-foreground">
          No sent, accepted or rejected quotations in this period.
        </p>
      )}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(280px,1fr)]">
        <Trend key={period.start + period.end} rows={selected} period={period} />
        <section className="p-5 border bg-card min-w-0">
          <h2 className="text-base font-semibold">Top customers</h2>
          <p className="text-xs text-muted-foreground mt-1">Ranked by accepted value</p>
          {!leaders.length && (
            <p className="text-muted-foreground mt-6">No accepted value in this period.</p>
          )}
          <ol className="mt-4 space-y-3">
            {leaders.map((c) => (
              <li key={c.id}>
                <div className="flex gap-2 justify-between mb-1">
                  <span className="truncate" title={c.name}>
                    {c.name}
                  </span>
                  <strong className="tabular-nums text-right break-all">{money(c.accepted)}</strong>
                </div>
                <div className="h-1.5 bg-muted rounded-full">
                  <div
                    className="h-full bg-teal-600 dark:bg-teal-400 rounded-full"
                    style={{
                      width: (Number(c.accepted) / Number(leaders[0].accepted)) * 100 + '%',
                    }}
                  />
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
      <section className="border bg-card overflow-hidden">
        <div className="flex flex-wrap justify-between items-center gap-2 p-5">
          <h2 className="text-base font-semibold">{group} performance</h2>
          <div className="flex gap-1">
            {['Customer', 'Category'].map((by) => (
              <Button
                key={by}
                size="sm"
                variant={by === group ? 'secondary' : 'ghost'}
                aria-pressed={by === group}
                onClick={() => setGroup(by)}
              >
                {by === 'Customer' ? 'Customers' : 'Categories'}
              </Button>
            ))}
          </div>
        </div>
        {summary.count > 0 ? (
          <div className="overflow-auto max-h-[440px]">
            <table className="w-full text-right tabular-nums whitespace-nowrap">
              <thead className="sticky top-0 bg-muted">
                <tr>
                  {[group, 'Count', 'Quoted', 'Accepted', 'Average', 'Acceptance', 'Rejection'].map(
                    (label) => (
                      <th scope="col" key={label} className="px-4 first:text-left">
                        {label}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y">
                {(group === 'Customer' ? customers : categories).map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 text-left font-medium max-w-60 truncate" title={item.name}>
                      {item.name}
                    </td>
                    <td className="px-4">{item.count}</td>
                    <td className="px-4">{money(item.quoted)}</td>
                    <td className="px-4">{money(item.accepted)}</td>
                    <td className="px-4">{item.average === null ? '—' : money(item.average)}</td>
                    <td className="px-4">{rate(item.acceptance)}</td>
                    <td className="px-4">{rate(item.rejection)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 pb-5 text-muted-foreground">No matching quotations.</p>
        )}
      </section>
      <p className="text-xs leading-5 text-muted-foreground">
        Quoted value and averages include Sent, Accepted and Rejected. Pending covers Sent. Decision
        rates use Accepted and Rejected only. Accepted quotations are separate from invoicing and
        payments. Changes to quotation details or status update earlier periods.
      </p>
    </>
  )
}

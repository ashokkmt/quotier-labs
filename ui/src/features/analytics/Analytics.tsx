import { useMemo, useState } from 'react'
import { Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select'
import { PageHeader } from '@/components/PageHeader'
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
    <div className="ql-workspace-stack">
      <PageHeader
        eyebrow="PERFORMANCE"
        title="Analytics"
        subtitle="Quotation performance by issue date"
        actions={
          <div className="w-48">
            <Select
              value={preset}
              onValueChange={(choice) => {
                setPreset(choice)
                if (choice === 'custom') setCustom(period)
                else setPeriod(months(today(), Number(choice)))
              }}
            >
              <SelectTrigger
                aria-label="Reporting period"
                className="!bg-[var(--btn-secondary-bg)] border-[var(--btn-secondary-border)] text-[13px] font-semibold text-[var(--btn-secondary-fg)]"
              >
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
        }
      />

      {preset === 'custom' && (
        <form
          className="flex flex-wrap items-end gap-3 rounded-[12px] border bg-card p-4"
          onSubmit={(e) => {
            e.preventDefault()
            setPeriod(custom)
          }}
        >
          <label className="grid gap-1.5 text-[13px] font-medium text-foreground">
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
          <label className="grid gap-1.5 text-[13px] font-medium text-foreground">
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
          <Button type="submit">Apply dates</Button>
          {custom.start && custom.end && custom.start > custom.end && (
            <p role="alert" className="text-[13px] font-medium text-destructive">
              End date must be on or after the start date.
            </p>
          )}
        </form>
      )}

      <section
        aria-label="Reporting period summary"
        className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border bg-card p-[15px]"
      >
        <div className="min-w-0">
          <p className="ql-eyebrow">CURRENT PERIOD</p>
          <p className="mt-1 text-[14px] font-bold leading-[20px] text-foreground tabular-nums">
            {dates(period)}
          </p>
        </div>
        <div className="min-w-0 sm:text-right">
          <p className="ql-eyebrow">COMPARE WITH</p>
          <p className="mt-1 text-[13px] font-medium leading-[20px] text-muted-foreground tabular-nums">
            Previous: {dates(compare)}
          </p>
        </div>
      </section>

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
  const [group, setGroup] = useState<'Customer' | 'Category'>('Customer')
  const leaders = customers.filter((c) => c.accepted > 0n).slice(0, 5)
  const summary = summarize(selected)
  return (
    <>
      <section className="space-y-4" aria-labelledby="key-metrics-heading">
        <h2
          id="key-metrics-heading"
          className="text-[20px] font-semibold leading-[27px] tracking-[-0.3px] text-foreground"
        >
          Key metrics
        </h2>
        <Metrics summary={summary} prior={summarize(inPeriod(rows, compare))} featuredQuoted />
      </section>

      {!summary.count && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-[12px] border bg-[var(--surface-tinted)] px-4 py-3 text-[13px] text-muted-foreground"
        >
          <Info className="size-4 shrink-0 text-[var(--eyebrow)]" aria-hidden />
          <span>No sent, accepted or rejected quotations in this period.</span>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(280px,1fr)]">
        <Trend key={period.start + period.end} rows={selected} period={period} />
        <section className="min-w-0 rounded-[12px] border bg-card p-5">
          <div className="border-b border-[var(--divider)] pb-3.5">
            <h2 className="text-[16px] font-semibold leading-[22px] text-foreground">
              Top customers
            </h2>
            <p className="mt-1 text-[12px] text-muted-foreground">Ranked by accepted value</p>
          </div>
          {!leaders.length ? (
            <p className="mt-5 text-[13px] text-muted-foreground">
              No accepted value in this period.
            </p>
          ) : (
            <ol className="mt-4 space-y-3.5">
              {leaders.map((c) => (
                <li key={c.id}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px]">
                    <span className="truncate font-medium text-foreground" title={c.name}>
                      {c.name}
                    </span>
                    <strong className="shrink-0 text-right font-semibold text-foreground tabular-nums">
                      {money(c.accepted)}
                    </strong>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full"
                      style={{
                        backgroundColor: 'var(--trend-accepted)',
                        width: (Number(c.accepted) / Number(leaders[0].accepted)) * 100 + '%',
                      }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <section className="overflow-hidden rounded-[12px] border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--divider)] px-5 py-4">
          <h2 className="text-[16px] font-semibold leading-[22px] text-foreground">
            {group} performance
          </h2>
          <div
            role="group"
            aria-label="Performance grouping"
            className="inline-flex items-center rounded-[8px] border border-[var(--divider)] bg-muted p-0.5"
          >
            {(['Customer', 'Category'] as const).map((by) => (
              <button
                key={by}
                type="button"
                aria-pressed={by === group}
                onClick={() => setGroup(by)}
                className="!rounded-[6px] px-3 py-1.5 text-[12px] font-semibold text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-card aria-pressed:text-primary"
              >
                {by === 'Customer' ? 'Customers' : 'Categories'}
              </button>
            ))}
          </div>
        </div>
        {summary.count > 0 ? (
          <div className="ql-table-viewport max-h-[440px] !rounded-none !border-0 overflow-auto">
            <table className="w-full whitespace-nowrap text-right text-[13px] tabular-nums">
              <thead className="ql-table-header sticky top-0 z-10">
                <tr>
                  {[group, 'Count', 'Quoted', 'Accepted', 'Average', 'Acceptance', 'Rejection'].map(
                    (label) => (
                      <th
                        scope="col"
                        key={label}
                        className="px-4 text-right text-[13px] font-semibold text-muted-foreground first:text-left"
                      >
                        {label}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--divider)]">
                {(group === 'Customer' ? customers : categories).map((item) => (
                  <tr key={item.id}>
                    <td
                      className="max-w-60 truncate px-4 text-left font-medium text-foreground"
                      title={item.name}
                    >
                      {item.name}
                    </td>
                    <td className="px-4 text-foreground">{item.count}</td>
                    <td className="px-4 text-foreground">{money(item.quoted)}</td>
                    <td className="px-4 text-foreground">{money(item.accepted)}</td>
                    <td className="px-4 text-foreground">
                      {item.average === null ? '—' : money(item.average)}
                    </td>
                    <td className="px-4 text-foreground">{rate(item.acceptance)}</td>
                    <td className="px-4 text-foreground">{rate(item.rejection)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 py-6 text-[13px] text-muted-foreground">No matching quotations.</p>
        )}
      </section>

      <p className="text-[12px] leading-[18px] text-muted-foreground">
        Quoted value and averages include Sent, Accepted and Rejected. Pending covers Sent. Decision
        rates use Accepted and Rejected only. Accepted quotations are separate from invoicing and
        payments. Changes to quotation details or status update earlier periods.
      </p>
    </>
  )
}

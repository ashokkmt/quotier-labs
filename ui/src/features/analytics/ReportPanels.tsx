import { useEffect, useState, useMemo, useLayoutEffect, useRef, type ReactNode } from 'react'
import {
  Loader2,
  ArrowRight,
  Send,
  CircleCheck,
  Clock3,
  Calculator,
  ThumbsUp,
  ThumbsDown,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { QuotationReport } from '../../../bindings/quotierlabs/internal/transport/wails/quotationhandler'
import { money } from '../quotations/pricing'
import { rate, trend, type ReportRow, type Period, type Summary } from './report'

export function Report({ children }: { children: (rows: ReportRow[]) => ReactNode }) {
  const [rows, setRows] = useState<ReportRow[]>()
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let current = true
    QuotationReport()
      .then((data) => {
        if (current) setRows(data ?? [])
      })
      .catch(() => {
        if (current) setFailed(true)
      })
    return () => {
      current = false
    }
  }, [retry])
  if (failed)
    return (
      <section role="alert" className="border bg-card p-6 space-y-4">
        <p>Could not load quotation data.</p>
        <Button
          variant="outline"
          onClick={() => {
            setFailed(false)
            setRetry((n) => n + 1)
          }}
        >
          Retry
        </Button>
      </section>
    )
  if (!rows)
    return (
      <p role="status" className="flex items-center gap-2 text-muted-foreground">
        <Loader2 className="size-4 animate-spin" /> Loading quotations…
      </p>
    )
  return children(rows)
}

export function Metrics({ summary, prior }: { summary: Summary; prior?: Summary }) {
  const cards = [
    { name: 'Quoted value', key: 'quoted', icon: Send, hint: summary.count + ' quoted' },
    {
      name: 'Accepted value',
      key: 'accepted',
      icon: CircleCheck,
      hint: summary.counts.ACCEPTED + ' accepted',
    },
    {
      name: 'Pending value',
      key: 'pending',
      icon: Clock3,
      hint: summary.counts.SENT + ' awaiting a decision',
    },
    ...(prior
      ? ([
          { name: 'Average quotation', key: 'average', icon: Calculator },
          { name: 'Acceptance rate', key: 'acceptance', icon: ThumbsUp },
          { name: 'Rejection rate', key: 'rejection', icon: ThumbsDown },
        ] as const)
      : []),
  ] as const
  function format(n: bigint | number | null) {
    return typeof n === 'bigint' ? money(n) : rate(n)
  }
  return (
    <dl className="grid gap-4 sm:grid-cols-3">
      {cards.map(({ name, key, icon: Icon }, i) => (
        <div key={key} className="min-w-0 bg-card border px-5 py-4">
          <dt className="flex items-center gap-2 text-muted-foreground font-medium">
            <Icon className="size-4 text-primary shrink-0" />
            {name}
          </dt>
          <dd className="mt-2 text-[clamp(18px,2.35cqw,26px)] font-heading font-bold tracking-tight tabular-nums break-all">
            {format(summary[key])}
          </dd>
          <dd className="text-xs mt-1 text-muted-foreground tabular-nums break-words">
            {prior ? 'Previous · ' + format(prior[key]) : 'hint' in cards[i] ? cards[i].hint : null}
          </dd>
        </div>
      ))}
    </dl>
  )
}

const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 2 })
export function Trend({
  rows,
  period,
  compactView = false,
}: {
  rows: ReportRow[]
  period: Period
  compactView?: boolean
}) {
  const [yearly, setYearly] = useState(
    !compactView && Number(period.end.slice(0, 4)) - Number(period.start.slice(0, 4)) > 1,
  )
  const [selected, setSelected] = useState('')
  const points = useMemo(() => trend(rows, period, yearly), [rows, period, yearly])
  const plot = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (plot.current) plot.current.scrollLeft = plot.current.scrollWidth
  }, [yearly, period.start, period.end])
  const peak = points.reduce((max, p) => (p.quoted > max ? p.quoted : max), 0n)
  const current = points.find((p) => p.key === selected) ?? points.at(-1)!
  const label = (key: string) =>
    yearly
      ? key
      : new Date(key + '-01T00:00:00').toLocaleDateString('en-IN', {
          month: 'short',
          year: 'numeric',
        })
  return (
    <section className="border bg-card p-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-base">
          {compactView ? 'Monthly trend' : 'Quotation trends'}
        </h2>
        {compactView ? (
          <Link
            className="flex items-center gap-1 font-medium text-primary hover:underline"
            to="/analytics"
          >
            Analytics <ArrowRight size={15} />
          </Link>
        ) : (
          <div className="inline-flex rounded-lg p-1 bg-muted">
            {['Monthly', 'Yearly'].map((title, i) => (
              <button
                key={title}
                type="button"
                aria-pressed={yearly === Boolean(i)}
                onClick={() => {
                  setSelected('')
                  setYearly(Boolean(i))
                }}
                className="text-xs px-3 py-1.5 font-medium transition-colors hover:text-primary aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm"
              >
                {title}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
        <strong className="text-foreground">{label(current.key)}</strong>
        <span>
          <i className="inline-block size-2 rounded-full bg-primary mr-1" />
          Quoted {money(current.quoted)}
        </span>
        <span>
          <i className="inline-block size-2 rounded-full bg-teal-600 dark:bg-teal-400 mr-1" />
          Accepted {money(current.accepted)}
        </span>
      </div>
      <div className="mt-5 flex gap-2 text-[11px] text-muted-foreground">
        <div className="flex flex-col justify-between text-right pb-5 -mt-2 -mb-2">
          {[4, 3, 2, 1, 0].map((n) => (
            <span key={n}>{peak || !n ? '₹' + compact.format((Number(peak) * n) / 400) : ''}</span>
          ))}
        </div>
        <div ref={plot} className="overflow-x-auto flex-1">
          <div className="relative flex" style={{ minWidth: points.length * 37 }}>
            <div aria-hidden className="absolute inset-0 bottom-5 flex flex-col justify-between">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="border-t border-dashed last:border-solid" />
              ))}
            </div>
            {points.map((p) => (
              <button
                type="button"
                key={p.key}
                aria-label={
                  label(p.key) + ', quoted ' + money(p.quoted) + ', accepted ' + money(p.accepted)
                }
                onFocus={() => setSelected(p.key)}
                onMouseEnter={() => setSelected(p.key)}
                onClick={() => setSelected(p.key)}
                className="relative flex-1 focus-visible:outline-offset-[-2px] hover:bg-primary/5 transition-colors"
              >
                <span className="flex items-end justify-center h-36 gap-1">
                  {(['quoted', 'accepted'] as const).map((k) => (
                    <span
                      key={k}
                      className={
                        'w-[24%] max-w-6 rounded-t transition-[height] motion-reduce:transition-none ' +
                        (k === 'quoted' ? 'bg-primary' : 'bg-teal-600 dark:bg-teal-400')
                      }
                      style={{
                        height: p[k] ? 'max(2px,' + (Number(p[k]) / Number(peak)) * 100 + '%)' : 0,
                      }}
                    />
                  ))}
                </span>
                <span
                  className={
                    'h-5 flex justify-center items-end ' +
                    (p.key === current.key ? 'font-semibold text-primary' : '')
                  }
                >
                  {yearly ? p.key : label(p.key).split(' ')[0]}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

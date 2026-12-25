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
import { cn } from '@/lib/utils'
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
      <section role="alert" className="space-y-4 rounded-[12px] border bg-card p-6">
        <p className="text-[14px] text-foreground">Could not load quotation data.</p>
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
      <p
        role="status"
        className="flex items-center gap-2 rounded-[12px] border bg-card px-5 py-4 text-[13px] text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin text-primary" /> Loading quotations…
      </p>
    )
  return children(rows)
}

export function Metrics({
  summary,
  prior,
  featuredQuoted = Boolean(prior),
}: {
  summary: Summary
  prior?: Summary
  featuredQuoted?: boolean
}) {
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
      {cards.map(({ name, key, icon: Icon }, i) => {
        const isFeatured = featuredQuoted && key === 'quoted'
        return (
          <div
            key={key}
            className={cn(
              'min-w-0 p-5',
              isFeatured ? 'ql-surface-tinted' : 'rounded-[12px] border bg-card',
            )}
          >
            <dt className="flex items-center gap-2.5 text-[12px] font-medium leading-[16px] text-muted-foreground">
              <span className="ql-icon-tile ql-icon-tile-sm">
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="truncate">{name}</span>
            </dt>
            <dd className="mt-3 break-words font-heading text-[28px] font-bold leading-[36px] tracking-[-0.5px] text-foreground tabular-nums">
              {format(summary[key])}
            </dd>
            <dd className="mt-1.5 break-words text-[12px] leading-[16px] text-muted-foreground tabular-nums">
              {prior
                ? 'Previous · ' + format(prior[key])
                : 'hint' in cards[i]
                  ? cards[i].hint
                  : null}
            </dd>
          </div>
        )
      })}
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
    <section className="min-w-0 rounded-[12px] border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[16px] font-semibold leading-[22px] text-foreground">
          {compactView ? 'Monthly trend' : 'Quotation trends'}
        </h2>
        {compactView ? (
          <Link
            className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline"
            to="/analytics"
          >
            Analytics <ArrowRight className="size-4" aria-hidden />
          </Link>
        ) : (
          <div
            role="group"
            aria-label="Trend interval"
            className="inline-flex items-center rounded-[8px] border border-[var(--divider)] bg-muted p-0.5"
          >
            {['Monthly', 'Yearly'].map((title, i) => (
              <button
                key={title}
                type="button"
                aria-pressed={yearly === Boolean(i)}
                onClick={() => {
                  setSelected('')
                  setYearly(Boolean(i))
                }}
                className="!rounded-[6px] px-3 py-1.5 text-[12px] font-semibold text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-card aria-pressed:text-primary"
              >
                {title}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted-foreground tabular-nums">
        <strong className="font-semibold text-foreground">{label(current.key)}</strong>
        <span className="inline-flex items-center gap-1.5">
          <i
            aria-hidden
            className="inline-block size-2 rounded-full"
            style={{ backgroundColor: 'var(--trend-quoted)' }}
          />
          Quoted {money(current.quoted)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i
            aria-hidden
            className="inline-block size-2 rounded-full"
            style={{ backgroundColor: 'var(--trend-accepted)' }}
          />
          Accepted {money(current.accepted)}
        </span>
      </div>
      <div className="mt-5 flex gap-2.5 text-[11px] leading-none text-muted-foreground tabular-nums">
        <div className="flex flex-col justify-between pb-6 text-right -mt-1.5 -mb-1.5">
          {[4, 3, 2, 1, 0].map((n) => (
            <span key={n}>{peak || !n ? '₹' + compact.format((Number(peak) * n) / 400) : ''}</span>
          ))}
        </div>
        <div ref={plot} className="flex-1 overflow-x-auto">
          <div className="relative flex" style={{ minWidth: points.length * 37 }}>
            <div aria-hidden className="absolute inset-0 bottom-6 flex flex-col justify-between">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="border-t border-[var(--divider)]" />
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
                className="relative flex-1 rounded-[6px] transition-colors hover:bg-accent/40 focus-visible:outline-offset-[-2px]"
              >
                <span className="flex h-36 items-end justify-center gap-1">
                  {(['quoted', 'accepted'] as const).map((k) => (
                    <span
                      key={k}
                      className="w-[24%] max-w-6 rounded-t-[3px] transition-[height] motion-reduce:transition-none"
                      style={{
                        backgroundColor:
                          k === 'quoted' ? 'var(--trend-quoted)' : 'var(--trend-accepted)',
                        height: p[k] ? 'max(2px,' + (Number(p[k]) / Number(peak)) * 100 + '%)' : 0,
                      }}
                    />
                  ))}
                </span>
                <span
                  className={cn(
                    'flex h-6 items-end justify-center text-[11px]',
                    p.key === current.key ? 'font-semibold text-primary' : 'text-muted-foreground',
                  )}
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

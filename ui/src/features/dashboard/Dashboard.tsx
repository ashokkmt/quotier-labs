import { GetActiveCompany } from '../../../bindings/quotierlabs/internal/transport/wails/companyhandler'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronRight, Plus, UserPlus, CalendarClock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/PageHeader'
import { CustomerCreateDialog } from '@/shared/components/CustomerCreateDialog'
import { cn } from '@/lib/utils'
import { Status } from '../../../bindings/quotierlabs/internal/domain/quotation/models'
import { StatusBadge } from '../quotations/components/StatusBadge'
import { calendarDate, money } from '../quotations/pricing'
import { followUps, months, today, summarize, type ReportRow } from '../analytics/report'
import { Metrics, Report, Trend } from '../analytics/ReportPanels'

export function Dashboard() {
  const [company, setCompany] = useState('')
  useEffect(() => {
    GetActiveCompany()
      .then((info) => setCompany(info?.name ?? ''))
      .catch(() => setCompany(''))
  }, [])
  const [adding, setAdding] = useState(false)
  return (
    <div className="ql-workspace-stack">
      <PageHeader
        eyebrow="WORKSPACE OVERVIEW"
        title="Dashboard"
        subtitle={`${company ? company + ' · ' : ''}All quotations · ${calendarDate(today())}`}
        actions={
          <>
            <Button variant="outline" onClick={() => setAdding(true)}>
              <UserPlus /> Add customer
            </Button>
            <Button asChild>
              <Link to="/quotations/new">
                <Plus /> New quotation
              </Link>
            </Button>
          </>
        }
      />
      <Report>{(rows) => <Overview rows={rows} />}</Report>
      {adding && (
        <CustomerCreateDialog open onOpenChange={setAdding} onSuccess={() => setAdding(false)} />
      )}
    </div>
  )
}

function Overview({ rows }: { rows: ReportRow[] }) {
  const date = today()
  const summary = summarize(rows)
  const tasks = followUps(rows, date)
  const statusColors: Record<string, string> = {
    DRAFT: 'bg-slate-400 dark:bg-slate-500',
    SENT: 'bg-[var(--trend-quoted)]',
    ACCEPTED: 'bg-[var(--trend-accepted)]',
    REJECTED: 'bg-destructive',
    CANCELLED: 'bg-amber-500 dark:bg-amber-400',
  }

  return (
    <>
      <section className="space-y-3.5" aria-labelledby="work-queue-heading">
        <div>
          <h2
            id="work-queue-heading"
            className="text-[20px] font-semibold leading-[27px] tracking-[-0.3px] text-foreground"
          >
            Work queue
          </h2>
          <p className="mt-1 text-[13px] leading-[19px] text-muted-foreground">
            Recent quotations and follow-ups at a glance.
          </p>
        </div>
        <div className="grid gap-4 min-[960px]:grid-cols-[minmax(0,1.45fr)_minmax(280px,1fr)]">
          <section className="min-w-0 rounded-[12px] border bg-card p-5">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--divider)] pb-3.5">
              <h3 className="text-[16px] font-semibold leading-[22px] text-foreground">
                Recent quotations
              </h3>
              <Link
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline"
                to="/quotations"
              >
                View all <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            {rows.length === 0 ? (
              <p className="pt-4 text-[13px] text-muted-foreground">
                Add a quotation PDF to start tracking your business.
              </p>
            ) : (
              <div className="mt-3.5 space-y-2.5">
                {rows.slice(0, 5).map((q) => (
                  <Link
                    key={q.ID}
                    to={'/quotations/' + q.ID}
                    className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[8px] border border-transparent bg-[var(--surface-tinted)] p-3 transition-[filter,border-color] hover:border-[var(--divider)] hover:brightness-105"
                  >
                    <div className="min-w-0 flex-1 basis-[140px]">
                      <p className="truncate text-[13px] font-semibold leading-[18px] text-foreground">
                        {q.CustomerName}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] leading-[15px] text-muted-foreground">
                        {q.Number} · {calendarDate(q.IssueDate)}
                      </p>
                    </div>
                    <div className="ml-auto flex shrink-0 items-center gap-3">
                      <StatusBadge status={q.Status} />
                      <span className="min-w-[76px] text-right text-[13px] font-semibold text-foreground tabular-nums">
                        {money(q.GrandTotal)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="flex min-w-0 flex-col rounded-[12px] border bg-card p-5">
            <div className="flex items-center gap-2.5 border-b border-[var(--divider)] pb-3.5">
              <span className="ql-icon-tile ql-icon-tile-sm">
                <CalendarClock className="size-4" aria-hidden />
              </span>
              <h3 className="text-[16px] font-semibold leading-[22px] text-foreground">
                Follow-ups
              </h3>
            </div>
            <div className="max-h-[340px] divide-y divide-[var(--divider)] overflow-y-auto">
              {(['overdue', 'upcoming'] as const).map((group) => (
                <div key={group} className="py-3.5 first:pt-3.5 last:pb-0">
                  <h4
                    className={cn(
                      'mb-1.5 text-[12px] font-semibold leading-[16px]',
                      group === 'overdue' && tasks.overdue.length
                        ? 'text-destructive'
                        : 'text-muted-foreground',
                    )}
                  >
                    {group === 'overdue' ? 'Overdue' : 'Today and upcoming'} · {tasks[group].length}
                  </h4>
                  {!tasks[group].length ? (
                    <p className="py-1.5 text-[13px] text-muted-foreground">
                      {group === 'overdue' ? 'No overdue follow-ups.' : 'No follow-ups scheduled.'}
                    </p>
                  ) : (
                    <div className="space-y-1">
                      {tasks[group].map((q) => (
                        <Link
                          key={q.ID}
                          to={'/quotations/' + q.ID}
                          className="-mx-2 flex items-center gap-3 rounded-[8px] px-2 py-2 transition-colors hover:bg-accent/55"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-medium leading-[18px] text-foreground">
                              {q.CustomerName}
                            </p>
                            <p className="truncate text-[11px] leading-[15px] text-muted-foreground">
                              {q.Number} · {q.Status === Status.StatusDraft ? 'Draft' : 'Sent'}
                            </p>
                          </div>
                          <span
                            className={cn(
                              'shrink-0 text-[12px] font-semibold tabular-nums',
                              group === 'overdue' ? 'text-destructive' : 'text-primary',
                            )}
                          >
                            {q.FollowUpDate === date ? 'Today' : calendarDate(q.FollowUpDate)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </section>

      <section className="space-y-4" aria-labelledby="performance-snapshot-heading">
        <h2
          id="performance-snapshot-heading"
          className="text-[20px] font-semibold leading-[27px] tracking-[-0.3px] text-foreground"
        >
          Performance snapshot
        </h2>
        <Metrics summary={summary} />
        <div className="grid gap-4 min-[960px]:grid-cols-[minmax(0,1.65fr)_minmax(260px,1fr)]">
          <Trend compactView rows={rows} period={months(date, 6)} />
          <section className="min-w-0 rounded-[12px] border bg-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[16px] font-semibold leading-[22px] text-foreground">
                By status
              </h3>
              <span className="text-[12px] font-medium text-muted-foreground tabular-nums">
                {rows.length} total
              </span>
            </div>
            <div className="my-4 flex h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
              {Object.entries(summary.counts).map(([key, value]) =>
                value > 0 ? (
                  <span className={statusColors[key]} style={{ flex: value }} key={key} />
                ) : null,
              )}
            </div>
            <div className="border-t border-[var(--divider)] pt-2">
              {Object.entries(summary.counts).map(([key, value]) => (
                <Link
                  key={key}
                  to={'/quotations?status=' + key}
                  className="-mx-2 flex items-center gap-2.5 rounded-[8px] px-2 py-2 text-[13px] font-medium text-foreground transition-colors hover:bg-accent/55"
                >
                  <span
                    aria-hidden
                    className={cn('size-2 shrink-0 rounded-full', statusColors[key])}
                  />
                  <span>{key[0] + key.slice(1).toLowerCase()}</span>
                  <strong className="ml-auto font-semibold tabular-nums">{value}</strong>
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              ))}
            </div>
          </section>
        </div>
      </section>
    </>
  )
}

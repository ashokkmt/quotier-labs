import { GetActiveCompany } from '../../../bindings/quotierlabs/internal/transport/wails/companyhandler'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronRight, Plus, UserPlus, CalendarClock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CustomerCreateDialog } from '@/shared/components/CustomerCreateDialog'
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
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <div className="min-w-0">
          <h1 className="font-heading">Dashboard</h1>
          <p className="break-words">
            {company && company + ' · '}All quotations · {calendarDate(today())}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setAdding(true)}>
            <UserPlus /> Add Customer
          </Button>
          <Button asChild>
            <Link to="/quotations/new">
              <Plus /> New Quotation
            </Link>
          </Button>
        </div>
      </div>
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
  const colors = {
    DRAFT: 'bg-slate-400',
    SENT: 'bg-primary',
    ACCEPTED: 'bg-teal-600 dark:bg-teal-400',
    REJECTED: 'bg-destructive',
    CANCELLED: 'bg-amber-500',
  }
  return (
    <>
      <Metrics summary={summary} />
      <div className="grid gap-5 min-[960px]:grid-cols-[minmax(0,1.65fr)_minmax(260px,1fr)]">
        <Trend compactView rows={rows} period={months(date, 6)} />
        <section className="border bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base">By status</h2>
            <span className="text-muted-foreground text-xs">{rows.length} total</span>
          </div>
          <div className="flex h-2 my-4 rounded-full overflow-hidden bg-muted" aria-hidden>
            {Object.entries(summary.counts).map(([key, value]) => (
              <span
                className={colors[key as keyof typeof colors]}
                style={{ flex: value }}
                key={key}
              />
            ))}
          </div>
          {Object.entries(summary.counts).map(([key, value]) => (
            <Link
              key={key}
              to={'/quotations?status=' + key}
              className="flex items-center gap-2.5 py-2 px-2 -mx-2 rounded-lg hover:bg-accent transition-colors"
            >
              <span className={'size-2 rounded-full ' + colors[key as keyof typeof colors]} />
              {key[0] + key.slice(1).toLowerCase()}
              <strong className="ml-auto tabular-nums">{value}</strong>
              <ChevronRight size={14} className="text-muted-foreground" />
            </Link>
          ))}
        </section>
        <section className="border bg-card min-w-0">
          <div className="p-5 flex justify-between items-center gap-2">
            <h2 className="font-semibold text-base">Recent quotations</h2>
            <Link
              className="flex items-center gap-1 text-primary font-medium hover:underline"
              to="/quotations"
            >
              View all <ArrowRight size={15} />
            </Link>
          </div>
          {rows.length === 0 && (
            <p className="px-5 pb-6 text-muted-foreground">
              Add a quotation PDF to start tracking your business.
            </p>
          )}
          {rows.slice(0, 5).map((q) => (
            <Link
              key={q.ID}
              to={'/quotations/' + q.ID}
              className="flex items-center gap-3 border-t px-5 py-3 transition-colors hover:bg-accent/60"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold truncate">{q.CustomerName}</p>
                <p className="text-muted-foreground truncate text-xs mt-1">
                  {q.Number} · {calendarDate(q.IssueDate)}
                </p>
              </div>
              <StatusBadge status={q.Status} />
              <span className="font-semibold text-right tabular-nums max-w-[40%] break-all">
                {money(q.GrandTotal)}
              </span>
            </Link>
          ))}
        </section>
        <section className="border bg-card min-w-0">
          <h2 className="flex items-center gap-2 p-5 text-base font-semibold">
            <CalendarClock size={17} className="text-primary" />
            Follow-ups
          </h2>
          <div className="max-h-[340px] overflow-y-auto">
            {(['overdue', 'upcoming'] as const).map((group) => (
              <div key={group} className="border-t px-5 py-3">
                <h3
                  className={
                    'font-semibold text-xs mb-1 ' +
                    (group === 'overdue' && tasks.overdue.length
                      ? 'text-destructive'
                      : 'text-muted-foreground')
                  }
                >
                  {group === 'overdue' ? 'Overdue' : 'Today & upcoming'} · {tasks[group].length}
                </h3>
                {!tasks[group].length && (
                  <p className="text-sm text-muted-foreground py-2">
                    {group === 'overdue' ? 'No overdue follow-ups.' : 'No follow-ups scheduled.'}
                  </p>
                )}
                {tasks[group].map((q) => (
                  <Link
                    key={q.ID}
                    to={'/quotations/' + q.ID}
                    className="flex items-center gap-2 py-2 px-2 -mx-2 rounded-lg transition-colors hover:bg-accent"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium truncate">{q.CustomerName}</p>
                      <p className="text-muted-foreground text-xs truncate">
                        {q.Number} · {q.Status === Status.StatusDraft ? 'Draft' : 'Sent'}
                      </p>
                    </div>
                    <span
                      className={
                        'text-xs font-medium ' +
                        (group === 'overdue' ? 'text-destructive' : 'text-primary')
                      }
                    >
                      {q.FollowUpDate === date ? 'Today' : calendarDate(q.FollowUpDate)}
                    </span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  )
}

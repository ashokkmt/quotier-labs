import { useState, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  FilePlus2,
  Search,
  Plus,
  ArrowUpDown,
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Loader2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ListPDFQuotations } from '../../../bindings/quotierlabs/internal/transport/wails/quotationhandler'
import {
  Status,
  type Record as Quote,
} from '../../../bindings/quotierlabs/internal/domain/quotation/models'
import { StatusBadge, StatusSelect } from './components/StatusBadge'
import { calendarDate, minorUnits, money } from './pricing'

const columns = [
  ['number', 'Quotation'],
  ['customer', 'Customer'],
  ['date', 'Issue date'],
  ['status', 'Status'],
  ['amount', 'Amount'],
]
const limit = 10
export function QuotationList() {
  const navigate = useNavigate()
  const [quotations, setQuotations] = useState<Quote[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [page, setPage] = useState(1)

  const [search, setSearch] = useState('')
  const [params, setParams] = useSearchParams()
  const status =
    Object.values(Status).find((value) => value === params.get('status')) ?? Status.$zero
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [minAmount, setMinAmount] = useState('')
  const [maxAmount, setMaxAmount] = useState('')
  const [sortBy, setSortBy] = useState('date')
  const [sortDesc, setSortDesc] = useState(true)

  useEffect(() => {
    let active = true
    const timer = setTimeout(async () => {
      setLoading(true)
      setError('')
      try {
        const min = minorUnits(minAmount),
          max = minorUnits(maxAmount)
        if ((minAmount && min === null) || (maxAmount && max === null))
          throw new Error('Enter a valid amount with up to two decimal places.')
        const data = await ListPDFQuotations({
          limit,
          offset: (page - 1) * limit,
          search: search.trim() || null,
          status: status || null,
          start_date: startDate || null,
          end_date: endDate || null,
          min_amount: min,
          max_amount: max,
          sort_by: sortBy,
          sort_desc: sortDesc,
          customer_id: null,
        })
        if (!data) throw new Error('Quotation list unavailable')
        if (active) {
          setQuotations(data.Items ?? [])
          setTotal(data.Total)
        }
      } catch (e) {
        if (active) setError(String(e))
      } finally {
        if (active) setLoading(false)
      }
    }, 180)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [page, search, status, startDate, endDate, minAmount, maxAmount, sortBy, sortDesc, retry])
  const handleSort = (col: string) => {
    setPage(1)
    if (sortBy === col) {
      setSortDesc(!sortDesc)
    } else {
      setSortBy(col)
      setSortDesc(true)
    }
  }

  return (
    <div className="space-y-7 pb-12">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold font-heading tracking-tight sm:text-3xl">Quotations</h1>
          <p className="text-muted-foreground">
            Find a quotation, review its PDF or update its status.
          </p>
        </div>
        <Button className="w-full sm:w-auto" onClick={() => navigate('/quotations/new')}>
          <Plus className="w-4 h-4 mr-2" /> New Quotation
        </Button>
      </div>

      <section className="ql-filters border bg-card">
        <h2 className="col-span-full text-base font-semibold mb-1">Filters</h2>
        <label>
          Search
          <div className="relative">
            <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
            <Input
              placeholder="Number, customer, subject or category"
              className="pl-8"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </div>
        </label>
        <label>
          Status
          <div className="relative">
            <StatusSelect
              value={status}
              all
              onChange={(value) => {
                setParams(value ? { status: value } : {}, { replace: true })
                setPage(1)
              }}
            />
          </div>
        </label>
        <label>
          Start date
          <div className="relative">
            <Input
              type="date"
              className="w-full"
              value={startDate}
              aria-label="Quotation date from"
              onChange={(e) => {
                setStartDate(e.target.value)
                setPage(1)
              }}
            />
          </div>
        </label>
        <label>
          End date
          <div className="relative">
            <Input
              type="date"
              className="w-full"
              value={endDate}
              aria-label="Quotation date to"
              onChange={(e) => {
                setEndDate(e.target.value)
                setPage(1)
              }}
            />
          </div>
        </label>
        <label>
          Min. amount
          <div className="relative">
            <span className="absolute top-2.5 left-3 text-muted-foreground">&#8377;</span>
            <Input
              aria-label="Minimum quotation amount"
              inputMode="decimal"
              placeholder="Minimum"
              className="pl-7"
              value={minAmount}
              onChange={(event) => {
                setMinAmount(event.target.value)
                setPage(1)
              }}
            />
          </div>
        </label>
        <label>
          Max. amount
          <div className="relative">
            <span className="absolute top-2.5 left-3 text-muted-foreground">&#8377;</span>
            <Input
              aria-label="Maximum quotation amount"
              inputMode="decimal"
              placeholder="Maximum"
              className="pl-7"
              value={maxAmount}
              onChange={(event) => {
                setMaxAmount(event.target.value)
                setPage(1)
              }}
            />
          </div>
        </label>
      </section>

      <div className="min-w-0 grid grid-cols-1 gap-4" aria-busy={loading}>
        {error ? (
          <div className="p-6 bg-card border" role="alert">
            {error}
            <Button className="ml-3" variant="outline" onClick={() => setRetry((n) => n + 1)}>
              Retry
            </Button>
          </div>
        ) : loading && !quotations.length ? (
          <div className="flex justify-center py-20" role="status">
            <Loader2 className="animate-spin text-primary" />
            <span className="sr-only">Loading quotations</span>
          </div>
        ) : !quotations.length ? (
          <div className="rounded-xl border bg-card p-10 text-center">
            <FilePlus2 className="mx-auto size-14 p-3.5 rounded-xl bg-background border text-primary mb-5" />
            <h3 className="text-lg font-semibold mb-2">No quotations found</h3>
            <p className="text-muted-foreground mb-4">
              {search || status || startDate || endDate || minAmount || maxAmount
                ? 'Try adjusting your filters.'
                : 'Upload your first quotation PDF to get started.'}
            </p>
            {!(search || status || startDate || endDate || minAmount || maxAmount) && (
              <Button
                variant="outline"
                className="text-primary border-primary"
                onClick={() => navigate('/quotations/new')}
              >
                <Plus size={16} className="mr-2" />
                New Quotation
              </Button>
            )}
          </div>
        ) : (
          <div className="min-w-0 border bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    {columns.map(([key, label]) => {
                      const Icon = sortBy === key ? (sortDesc ? ArrowDown : ArrowUp) : ArrowUpDown
                      return (
                        <th
                          key={key}
                          aria-sort={
                            sortBy === key ? (sortDesc ? 'descending' : 'ascending') : 'none'
                          }
                          className="px-4"
                        >
                          <button
                            className={
                              'flex w-full items-center gap-1 whitespace-nowrap hover:text-primary ' +
                              (key === 'amount' ? 'justify-end' : '')
                            }
                            onClick={() => handleSort(key)}
                          >
                            {label}
                            <Icon size={13} />
                          </button>
                        </th>
                      )
                    })}
                    <th aria-label="View" />
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {quotations.map((q) => (
                    <tr
                      key={q.ID}
                      className="cursor-pointer"
                      onClick={() => navigate('/quotations/' + q.ID)}
                    >
                      <td className="px-4 py-3 max-w-64">
                        <Link
                          className="block truncate font-semibold text-primary hover:underline"
                          onClick={(e) => e.stopPropagation()}
                          to={'/quotations/' + q.ID}
                        >
                          {q.Number}
                        </Link>
                        <div className="truncate text-muted-foreground" title={q.Subject}>
                          {q.Subject}
                        </div>
                      </td>
                      <td className="px-4 max-w-48 truncate" title={q.CustomerName}>
                        {q.CustomerName}
                      </td>
                      <td className="px-4 whitespace-nowrap text-muted-foreground">
                        {calendarDate(q.IssueDate)}
                      </td>
                      <td className="px-4">
                        <StatusBadge status={q.Status} />
                      </td>
                      <td className="px-4 text-right font-semibold tabular-nums">
                        {money(q.GrandTotal)}
                      </td>
                      <td className="pr-4 text-muted-foreground">
                        <ChevronRight size={16} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {total > limit && (
              <div className="flex flex-col gap-3 border-t bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm text-muted-foreground">
                  Showing {(page - 1) * limit + 1} to {Math.min(page * limit, total)} of {total}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page * limit >= total}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronRight,
  FilePlus2,
  FileText,
  Loader2,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
] as const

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

  const [filtersOpen, setFiltersOpen] = useState(false)
  const [draftStatus, setDraftStatus] = useState<Status>(status)
  const [draftStartDate, setDraftStartDate] = useState('')
  const [draftEndDate, setDraftEndDate] = useState('')
  const [draftMinAmount, setDraftMinAmount] = useState('')
  const [draftMaxAmount, setDraftMaxAmount] = useState('')
  const [filterError, setFilterError] = useState('')

  const activeAdvancedCount = [startDate, endDate, minAmount, maxAmount].filter(Boolean).length
  const hasFilters = Boolean(
    search.trim() || status || startDate || endDate || minAmount || maxAmount,
  )

  useEffect(() => {
    let active = true
    const timer = setTimeout(async () => {
      setLoading(true)
      setError('')
      try {
        const min = minorUnits(minAmount)
        const max = minorUnits(maxAmount)
        if ((minAmount && min === null) || (maxAmount && max === null)) {
          throw new Error('Enter a valid amount with up to two decimal places.')
        }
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

  const openFilters = () => {
    setDraftStatus(status)
    setDraftStartDate(startDate)
    setDraftEndDate(endDate)
    setDraftMinAmount(minAmount)
    setDraftMaxAmount(maxAmount)
    setFilterError('')
    setFiltersOpen(true)
  }

  const applyFilters = () => {
    const min = minorUnits(draftMinAmount)
    const max = minorUnits(draftMaxAmount)
    if ((draftMinAmount.trim() && min === null) || (draftMaxAmount.trim() && max === null)) {
      setFilterError('Enter a valid amount with up to two decimal places.')
      return
    }
    setFilterError('')
    setParams(draftStatus ? { status: draftStatus } : {}, { replace: true })
    setStartDate(draftStartDate)
    setEndDate(draftEndDate)
    setMinAmount(draftMinAmount.trim())
    setMaxAmount(draftMaxAmount.trim())
    setPage(1)
    setFiltersOpen(false)
  }

  const clearDraftFilters = () => {
    setDraftStatus(Status.$zero)
    setDraftStartDate('')
    setDraftEndDate('')
    setDraftMinAmount('')
    setDraftMaxAmount('')
    setFilterError('')
  }

  const clearAllFilters = () => {
    setSearch('')
    setParams({}, { replace: true })
    setStartDate('')
    setEndDate('')
    setMinAmount('')
    setMaxAmount('')
    setPage(1)
  }

  return (
    <div className="ql-workspace-stack">
      <PageHeader
        eyebrow="SALES WORKSPACE"
        title="Quotations"
        subtitle="Find a quotation, review its PDF or update its status."
        actions={
          <Button className="w-full sm:w-auto" onClick={() => navigate('/quotations/new')}>
            <Plus aria-hidden="true" />
            New quotation
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[240px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            aria-label="Search quotations"
            placeholder="Search by quotation, customer, subject or category"
            className="bg-[var(--field)] pl-9"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
          />
        </div>
        <div className="w-[180px] min-w-[135px] shrink-0">
          <StatusSelect
            value={status}
            all
            onChange={(value) => {
              setParams(value ? { status: value } : {}, { replace: true })
              setPage(1)
            }}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          className="shrink-0"
          aria-expanded={filtersOpen}
          aria-haspopup="dialog"
          onClick={openFilters}
        >
          <SlidersHorizontal aria-hidden="true" />
          Filters
          {activeAdvancedCount > 0 && (
            <span
              aria-label={`${activeAdvancedCount} active filters`}
              className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--icon-tile)] px-1.5 text-[11px] font-bold text-[var(--nav-active-fg)] tabular-nums"
            >
              {activeAdvancedCount}
            </span>
          )}
        </Button>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4" aria-busy={loading}>
        {error ? (
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border bg-card p-6"
            role="alert"
          >
            <p className="min-w-0 break-words text-sm text-destructive">{error}</p>
            <Button variant="outline" onClick={() => setRetry((n) => n + 1)}>
              Retry
            </Button>
          </div>
        ) : loading && !quotations.length ? (
          <div className="flex justify-center rounded-[12px] border bg-card py-20" role="status">
            <Loader2 className="size-5 animate-spin text-primary" />
            <span className="sr-only">Loading quotations</span>
          </div>
        ) : !quotations.length ? (
          <div className="rounded-[12px] border bg-card p-12 text-center">
            <div className="ql-icon-tile ql-icon-tile-md mx-auto mb-4">
              {hasFilters ? (
                <FileText className="size-[18px]" aria-hidden="true" />
              ) : (
                <FilePlus2 className="size-[18px]" aria-hidden="true" />
              )}
            </div>
            <h2 className="text-[18px] font-semibold leading-6 text-foreground">
              {hasFilters ? 'No quotations found' : 'No quotations yet'}
            </h2>
            <p className="mx-auto mt-1.5 max-w-sm text-[13px] text-muted-foreground">
              {hasFilters
                ? 'Try adjusting your search or filter criteria.'
                : 'Upload your first quotation PDF to get started.'}
            </p>
            <div className="mt-5">
              {hasFilters ? (
                <Button variant="outline" onClick={clearAllFilters}>
                  Clear filters
                </Button>
              ) : (
                <Button onClick={() => navigate('/quotations/new')}>
                  <Plus aria-hidden="true" />
                  Create first quotation
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="min-w-0 overflow-hidden rounded-[12px] border bg-card">
            <div className="ql-table-viewport rounded-none border-0 bg-transparent">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="ql-table-header">
                  <tr>
                    {columns.map(([key, label]) => {
                      const Icon = sortBy === key ? (sortDesc ? ArrowDown : ArrowUp) : ArrowUpDown
                      return (
                        <th
                          key={key}
                          aria-sort={
                            sortBy === key ? (sortDesc ? 'descending' : 'ascending') : 'none'
                          }
                          className="px-[17px] text-muted-foreground"
                        >
                          <button
                            type="button"
                            className={
                              'flex w-full items-center gap-1.5 whitespace-nowrap transition-colors hover:text-primary ' +
                              (key === 'amount' ? 'justify-end' : '')
                            }
                            onClick={() => handleSort(key)}
                          >
                            {label}
                            <Icon size={13} aria-hidden="true" />
                          </button>
                        </th>
                      )
                    })}
                    <th className="w-10" aria-label="View" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--divider)]">
                  {quotations.map((q) => (
                    <tr
                      key={q.ID}
                      className="cursor-pointer transition-colors"
                      onClick={() => navigate('/quotations/' + q.ID)}
                    >
                      <td className="max-w-64 px-[17px] py-3">
                        <Link
                          className="block truncate font-semibold text-primary hover:underline"
                          onClick={(e) => e.stopPropagation()}
                          to={'/quotations/' + q.ID}
                        >
                          {q.Number}
                        </Link>
                        <div
                          className="truncate text-[12px] text-muted-foreground"
                          title={q.Subject}
                        >
                          {q.Subject}
                        </div>
                      </td>
                      <td className="max-w-48 truncate px-[17px]" title={q.CustomerName}>
                        {q.CustomerName}
                      </td>
                      <td className="whitespace-nowrap px-[17px] text-muted-foreground">
                        {calendarDate(q.IssueDate)}
                      </td>
                      <td className="px-[17px]">
                        <StatusBadge status={q.Status} />
                      </td>
                      <td className="whitespace-nowrap px-[17px] text-right font-semibold tabular-nums">
                        {money(q.GrandTotal)}
                      </td>
                      <td className="pr-4 text-muted-foreground">
                        <ChevronRight size={16} aria-hidden="true" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {total > limit && (
              <div className="flex flex-col gap-3 border-t border-[var(--divider)] bg-[var(--table-header)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-[13px] text-muted-foreground">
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

      <Dialog
        open={filtersOpen}
        onOpenChange={(open) => {
          if (open) {
            openFilters()
          } else {
            setFiltersOpen(false)
            setFilterError('')
          }
        }}
      >
        <DialogContent className="ql-dialog-surface max-w-[380px] gap-5 p-6">
          <DialogHeader className="space-y-1.5 text-left">
            <DialogTitle>Filter quotations</DialogTitle>
            <DialogDescription>Narrow the list by status, issue date, or amount.</DialogDescription>
          </DialogHeader>

          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              applyFilters()
            }}
          >
            <div className="grid gap-1.5">
              <span className="text-[13px] font-medium text-foreground">Status</span>
              <StatusSelect value={draftStatus} all onChange={setDraftStatus} />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="grid min-w-0 gap-1.5 text-[13px] font-medium text-foreground">
                Start date
                <Input
                  type="date"
                  aria-label="Quotation date from"
                  value={draftStartDate}
                  onChange={(e) => setDraftStartDate(e.target.value)}
                />
              </label>
              <label className="grid min-w-0 gap-1.5 text-[13px] font-medium text-foreground">
                End date
                <Input
                  type="date"
                  aria-label="Quotation date to"
                  value={draftEndDate}
                  onChange={(e) => setDraftEndDate(e.target.value)}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="grid min-w-0 gap-1.5 text-[13px] font-medium text-foreground">
                Min. amount
                <div className="relative">
                  <span
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  >
                    &#8377;
                  </span>
                  <Input
                    aria-label="Minimum quotation amount"
                    inputMode="decimal"
                    placeholder="Minimum"
                    className="pl-7 tabular-nums"
                    value={draftMinAmount}
                    onChange={(event) => {
                      setDraftMinAmount(event.target.value)
                      setFilterError('')
                    }}
                  />
                </div>
              </label>
              <label className="grid min-w-0 gap-1.5 text-[13px] font-medium text-foreground">
                Max. amount
                <div className="relative">
                  <span
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  >
                    &#8377;
                  </span>
                  <Input
                    aria-label="Maximum quotation amount"
                    inputMode="decimal"
                    placeholder="Maximum"
                    className="pl-7 tabular-nums"
                    value={draftMaxAmount}
                    onChange={(event) => {
                      setDraftMaxAmount(event.target.value)
                      setFilterError('')
                    }}
                  />
                </div>
              </label>
            </div>

            {filterError && (
              <p role="alert" className="text-[13px] font-medium text-destructive">
                {filterError}
              </p>
            )}

            <DialogFooter className="flex-row flex-wrap items-center justify-between gap-2 pt-1 sm:justify-between sm:space-x-0">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-muted-foreground hover:text-foreground"
                onClick={clearDraftFilters}
              >
                Clear
              </Button>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" onClick={() => setFiltersOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Apply filters</Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

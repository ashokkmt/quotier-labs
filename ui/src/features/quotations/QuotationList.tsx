import { Outlet } from 'react-router-dom'
import { FilePlus2 } from 'lucide-react'
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ListQuotations,
  DuplicateQuotation,
  DeleteQuotation,
} from '../../../bindings/quotierlabs/internal/transport/wails/quotationhandler'
import { Button } from '@/components/ui/button'
import { StatusBadge } from './components/StatusBadge'
import { useToast } from '@/hooks/use-toast'
import { Loader2, Plus, Copy, Eye, Edit, Trash2, Search, ArrowUpDown } from 'lucide-react'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { DeleteConfirmDialog } from '@/shared/components/DeleteConfirmDialog'

export function QuotationList() {
  const [quotations, setQuotations] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Filters and Pagination
  const [page, setPage] = useState(1)
  const [limit] = useState(10)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('ALL')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [minAmount, setMinAmount] = useState('')
  const [maxAmount, setMaxAmount] = useState('')
  const [sortBy, setSortBy] = useState('date')
  const [sortDesc, setSortDesc] = useState(true)

  const navigate = useNavigate()
  const { toast } = useToast()

  const loadQuotations = async () => {
    setLoading(true)
    try {
      const offset = (page - 1) * limit
      const endOfSelectedDate = endDate ? new Date(endDate) : null
      endOfSelectedDate?.setHours(23, 59, 59, 999)
      const data = await ListQuotations({
        limit,
        offset,
        status: status === 'ALL' ? null : status,
        search: search || null,
        sort_by: sortBy || null,
        sort_desc: sortDesc,
        customer_id: null,
        template_id: null,
        start_date: startDate ? new Date(startDate).toISOString() : null,
        end_date: endOfSelectedDate?.toISOString() ?? null,
        min_amount: minAmount ? Math.round(Number(minAmount) * 100) : null,
        max_amount: maxAmount ? Math.round(Number(maxAmount) * 100) : null,
      })
      if (!data) throw new Error('Quotation list unavailable')
      setQuotations(data.items || [])
      setTotal(data.total || 0)
    } catch (err: any) {
      toast({
        title: 'Failed to load quotations',
        description: err.toString(),
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      loadQuotations()
    }, 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, limit, search, status, sortBy, sortDesc, startDate, endDate, minAmount, maxAmount])

  const handleDuplicate = async (id: string) => {
    try {
      const res = await DuplicateQuotation(id)
      if (!res) throw new Error('Quotation duplication failed')
      toast({ title: 'Quotation duplicated successfully' })
      navigate(`/quotations/${res.id}/edit`)
    } catch (err: any) {
      toast({
        title: 'Failed to duplicate quotation',
        description: err.toString(),
        variant: 'destructive',
      })
    }
  }

  const handleDelete = async (id: string) => {
    setDeleting(true)
    try {
      await DeleteQuotation(id)
      setQuotations((current) => current.filter((quotation) => quotation.id !== id))
      setTotal((current) => Math.max(0, current - 1))
      setDeleteId(null)
      toast({ title: 'Quotation deleted' })
    } catch (err: any) {
      toast({
        title: 'Failed to delete quotation',
        description: err.toString(),
        variant: 'destructive',
      })
    } finally {
      setDeleting(false)
    }
  }

  const handleSort = (col: string) => {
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
          <p className="text-muted-foreground">Manage your past and current quotations.</p>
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
              placeholder="Search by number or customer..."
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
            <Select
              value={status}
              onValueChange={(value) => {
                setStatus(value)
                setPage(1)
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="DRAFT">Draft</SelectItem>
                <SelectItem value="FINALIZED">Finalized</SelectItem>
                <SelectItem value="SENT">Sent</SelectItem>
                <SelectItem value="EXPIRED">Expired</SelectItem>
              </SelectContent>
            </Select>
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
                setMinAmount(event.target.value.replace(/[^0-9.]/g, ''))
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
                setMaxAmount(event.target.value.replace(/[^0-9.]/g, ''))
                setPage(1)
              }}
            />
          </div>
        </label>
      </section>
      <Outlet />
      <div className="min-w-0 grid grid-cols-1 gap-4">
        {loading && quotations.length === 0 ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : quotations.length === 0 ? (
          <div className="rounded-xl border bg-card p-10 text-center">
            <FilePlus2 className="mx-auto size-14 p-3.5 rounded-xl bg-background border text-primary mb-5" />
            <h3 className="text-lg font-semibold mb-2">No quotations found</h3>
            <p className="text-muted-foreground mb-4">
              {search || status !== 'ALL' || startDate || endDate || minAmount || maxAmount
                ? 'Try adjusting your filters.'
                : 'Create your first quotation from scratch or a template.'}
            </p>
            {!(search || status !== 'ALL' || startDate || endDate || minAmount || maxAmount) && (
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
          <div className="min-w-0 rounded-xl border bg-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th
                      className="px-4 py-3 font-medium cursor-pointer hover:bg-muted/70"
                      onClick={() => handleSort('number')}
                    >
                      <div className="flex items-center">
                        Number <ArrowUpDown className="ml-1 w-3 h-3" />
                      </div>
                    </th>
                    <th
                      className="px-4 py-3 font-medium cursor-pointer hover:bg-muted/70"
                      onClick={() => handleSort('customer')}
                    >
                      <div className="flex items-center">
                        Customer <ArrowUpDown className="ml-1 w-3 h-3" />
                      </div>
                    </th>
                    <th
                      className="px-4 py-3 font-medium cursor-pointer hover:bg-muted/70"
                      onClick={() => handleSort('date')}
                    >
                      <div className="flex items-center">
                        Date <ArrowUpDown className="ml-1 w-3 h-3" />
                      </div>
                    </th>
                    <th
                      className="px-4 py-3 font-medium cursor-pointer hover:bg-muted/70"
                      onClick={() => handleSort('status')}
                    >
                      <div className="flex items-center">
                        Status <ArrowUpDown className="ml-1 w-3 h-3" />
                      </div>
                    </th>
                    <th
                      className="px-4 py-3 font-medium cursor-pointer hover:bg-muted/70"
                      onClick={() => handleSort('amount')}
                    >
                      <div className="flex items-center justify-end">
                        Amount <ArrowUpDown className="ml-1 w-3 h-3" />
                      </div>
                    </th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {quotations.map((q) => (
                    <tr key={q.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-medium">{q.number || 'Draft'}</td>
                      <td className="px-4 py-3">{q.customer_name}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {new Date(q.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={q.status} />
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {((q.expected_total ?? q.grand_total) / 100).toLocaleString('en-IN', {
                          style: 'currency',
                          currency: 'INR',
                        })}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-primary"
                            onClick={() => navigate(`/quotations/${q.id}/edit`)}
                          >
                            {q.status === 'DRAFT' ? (
                              <Edit className="w-4 h-4 mr-1" />
                            ) : (
                              <Eye className="w-4 h-4 mr-1" />
                            )}
                            {q.status === 'DRAFT' ? 'Edit' : 'View'}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDuplicate(q.id)}
                            title="Duplicate"
                          >
                            <Copy className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteId(q.id)}
                            title={q.status === 'DRAFT' ? 'Delete' : 'Only drafts can be deleted'}
                            disabled={q.status !== 'DRAFT'}
                            className="text-destructive"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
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
      <DeleteConfirmDialog
        open={Boolean(deleteId)}
        title="Delete quotation?"
        description="This draft and its saved document will be permanently deleted."
        deleting={deleting}
        onOpenChange={(open) => !open && setDeleteId(null)}
        onConfirm={() => deleteId && handleDelete(deleteId)}
      />
    </div>
  )
}

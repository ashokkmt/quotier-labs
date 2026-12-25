import { useState, useEffect } from 'react'
import { Plus, Search, MoreVertical, Pencil, Trash } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useToast } from '@/hooks/use-toast'
import { CustomerCreateDialog } from '../../shared/components/CustomerCreateDialog'
import { DeleteConfirmDialog } from '../../shared/components/DeleteConfirmDialog'

import {
  ListCustomers,
  DeleteCustomer,
} from '../../../bindings/quotierlabs/internal/transport/wails/customerhandler'
import type * as customer from '../../../bindings/quotierlabs/internal/application/customer/models'

export function CustomerList() {
  const [customers, setCustomers] = useState<customer.CustomerDTO[]>([])
  const [query, setQuery] = useState('')
  const filtered = customers.filter((c) =>
    [c.name, c.company_name, c.email, c.phone, c.state]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState<customer.CustomerDTO | null>(null)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const { toast } = useToast()

  const loadCustomers = async () => {
    setLoading(true)
    try {
      const result = await ListCustomers({ limit: 100, offset: 0 })
      if (!result) throw new Error('Customer list unavailable')
      const items = [...(result.items ?? [])]
      while (items.length < result.total) {
        const page = await ListCustomers({ limit: 100, offset: items.length })
        if (!page) throw new Error('Customer list unavailable')
        if (!page.items?.length) break
        items.push(...page.items)
      }
      setCustomers(items)
    } catch (err) {
      console.error(err)
      toast({ title: 'Failed to load customers', variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCustomers()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleDelete = async (id: string) => {
    setDeleting(true)
    try {
      await DeleteCustomer(id)
      setCustomers((current) => current.filter((customer) => customer.id !== id))
      setDeleteId(null)
      toast({ title: 'Customer deleted successfully' })
    } catch (err) {
      console.error(err)
      toast({ title: 'Failed to delete customer', variant: 'destructive' })
    } finally {
      setDeleting(false)
    }
  }

  const openAddDialog = () => {
    setEditingCustomer(null)
    setDialogOpen(true)
  }

  return (
    <div className="ql-workspace-stack pb-12">
      <PageHeader
        eyebrow="DIRECTORY"
        title="Customers"
        subtitle="Manage your clients and billing details."
        actions={
          <Button className="w-full sm:w-auto" onClick={openAddDialog}>
            <Plus className="h-4 w-4" /> Add Customer
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border bg-card px-5 py-3.5">
        <div className="relative flex w-full max-w-[360px] items-center">
          <Search
            className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            aria-label="Search customers"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search customers..."
            className="pl-9"
          />
        </div>
        <span className="text-[13px] tabular-nums text-muted-foreground">
          {filtered.length} customer{filtered.length === 1 ? '' : 's'}
        </span>
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading customers">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-[72px] animate-pulse rounded-[12px] bg-card p-4" />
          ))}
        </div>
      ) : customers.length === 0 ? (
        <Card className="flex flex-col items-center justify-center rounded-[12px] border border-dashed bg-card px-6 py-12 text-center">
          <div className="ql-icon-tile mb-4 h-12 w-12 rounded-[12px]">
            <Plus className="h-5 w-5" aria-hidden="true" />
          </div>
          <h3 className="mb-1.5 text-[18px] font-semibold text-foreground">No customers yet</h3>
          <p className="mb-5 max-w-[36ch] text-sm text-muted-foreground">
            Add your first customer to start creating quotations.
          </p>
          <Button onClick={openAddDialog}>
            <Plus className="h-4 w-4" /> Add Customer
          </Button>
        </Card>
      ) : (
        <div className="ql-table-viewport">
          <table className="w-full text-left text-sm">
            <thead className="ql-table-header text-[13px] text-muted-foreground">
              <tr>
                <th className="px-6 py-3 font-semibold">Name / Company</th>
                <th className="px-6 py-3 font-semibold">Contact</th>
                <th className="px-6 py-3 font-semibold">State</th>
                <th className="px-6 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--divider)]">
              {!filtered.length && (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-muted-foreground">
                    No matching customers
                  </td>
                </tr>
              )}
              {filtered.map((c) => (
                <tr key={c.id} className="transition-colors">
                  <td className="px-6 py-4">
                    <div className="font-semibold text-foreground">{c.name}</div>
                    {c.company_name && (
                      <div className="mt-0.5 text-xs text-muted-foreground">{c.company_name}</div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-foreground">{c.email || '—'}</div>
                    {c.phone && (
                      <div className="mt-0.5 text-xs text-muted-foreground">{c.phone}</div>
                    )}
                  </td>
                  <td className="px-6 py-4 text-foreground">{c.state || '—'}</td>
                  <td className="px-6 py-4 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          aria-label={`Actions for ${c.name}`}
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => {
                            setEditingCustomer(c)
                            setDialogOpen(true)
                          }}
                        >
                          <Pencil className="mr-2 h-4 w-4" /> Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => setDeleteId(c.id)}
                        >
                          <Trash className="mr-2 h-4 w-4" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dialogOpen && (
        <CustomerCreateDialog
          open={dialogOpen}
          customer={editingCustomer}
          onOpenChange={(open) => {
            setDialogOpen(open)
            if (!open) setEditingCustomer(null)
          }}
          onSuccess={() => {
            setDialogOpen(false)
            loadCustomers()
          }}
        />
      )}
      <DeleteConfirmDialog
        open={Boolean(deleteId)}
        title="Delete customer?"
        description="This customer will be permanently deleted. This cannot be undone."
        deleting={deleting}
        onOpenChange={(open) => !open && setDeleteId(null)}
        onConfirm={() => deleteId && handleDelete(deleteId)}
      />
    </div>
  )
}

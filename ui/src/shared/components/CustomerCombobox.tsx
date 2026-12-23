import { useState, useEffect } from 'react'
import { Check, ChevronsUpDown, Plus, Search } from 'lucide-react'
import { Command as CommandPrimitive } from 'cmdk'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Command, CommandGroup, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { CustomerCreateDialog } from './CustomerCreateDialog'
import {
  GetCustomer,
  SearchCustomers,
} from '../../../bindings/quotierlabs/internal/transport/wails/customerhandler'

export function CustomerCombobox({
  value,
  onChange,
}: {
  value?: string
  onChange: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([])
  const [selected, setSelected] = useState<{ id: string; name: string } | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!value || selected?.id === value) return
    let active = true
    GetCustomer(value)
      .then((c) => {
        if (active) setSelected(c)
      })
      .catch(() => {
        if (active) setError(true)
      })
    return () => {
      active = false
    }
  }, [value, selected?.id])
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (!open) return
    let active = true
    const timer = setTimeout(() => {
      SearchCustomers(search)
        .then((res) => {
          if (active) {
            setCustomers(res || [])
            setError(false)
          }
        })
        .catch(() => {
          if (active) setError(true)
        })
    }, 300)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [search, open])

  const selectedCustomer = selected?.id === value ? selected : customers.find((c) => c.id === value)

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            type="button"
            role="combobox"
            aria-label="Customer"
            aria-expanded={open}
            className="w-full justify-between"
          >
            <span className="truncate">
              {selectedCustomer?.name || (value ? 'Customer unavailable' : 'Select customer...')}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={6}
          className="w-[var(--radix-popover-trigger-width)] min-w-[260px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border-border/80 bg-popover p-0 shadow-lg"
        >
          <Command label="Search customers" shouldFilter={false} className="rounded-xl">
            <div className="relative flex items-center p-2.5">
              <Search className="pointer-events-none absolute ml-3 size-4 text-muted-foreground" />
              <CommandPrimitive.Input asChild value={search} onValueChange={setSearch}>
                <Input className="h-[42px] pl-9" placeholder="Search customers..." />
              </CommandPrimitive.Input>
            </div>
            <CommandList className="max-h-64 overscroll-contain px-1.5 pb-1.5">
              {error && (
                <p role="alert" className="p-3 text-destructive">
                  Could not load customers.
                </p>
              )}
              {!error && customers.length === 0 && (
                <p className="py-3 text-center text-sm text-muted-foreground">
                  No customers found.
                </p>
              )}
              <CommandGroup className="p-0">
                {customers.map((customer) => (
                  <CommandItem
                    hoverOnly
                    className="h-9 cursor-pointer rounded-md px-3"
                    key={customer.id}
                    value={customer.id}
                    onSelect={(currentValue: string) => {
                      setSelected(customer)
                      onChange(currentValue === value ? '' : currentValue)
                      setOpen(false)
                    }}
                  >
                    <span className="truncate">{customer.name}</span>
                    {value === customer.id && <Check className="ml-auto text-primary" />}
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandGroup className="mt-1 border-t border-border/70 p-0 pt-1">
                <CommandItem
                  hoverOnly
                  onSelect={() => {
                    setOpen(false)
                    setDialogOpen(true)
                  }}
                  className="h-9 cursor-pointer rounded-md px-3 font-medium text-primary"
                >
                  <Plus /> Create New Customer
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {dialogOpen && (
        <CustomerCreateDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          onSuccess={(c) => {
            setDialogOpen(false)
            // Add to list and select it
            setSelected(c)
            setSearch('')
            setCustomers((prev) => [c, ...prev])
            onChange(c.id)
          }}
        />
      )}
    </>
  )
}

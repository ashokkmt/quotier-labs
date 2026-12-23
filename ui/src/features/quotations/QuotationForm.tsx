import { useState } from 'react'
import { ChevronDown, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { CustomerCombobox } from '@/shared/components/CustomerCombobox'
import {
  Status,
  type Record as Quote,
} from '../../../bindings/quotierlabs/internal/domain/quotation/models'
import { StatusSelect } from './components/StatusBadge'
import { price, decimal, money } from './pricing'

function blank(): Quote {
  const now = new Date()
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  return {
    ID: '',
    CompanyID: '',
    CustomerID: '',
    CustomerName: '',
    Number: '',
    Subject: '',
    IssueDate: today,
    Status: Status.StatusDraft,
    Category: null,
    Notes: null,
    ValidUntil: null,
    FollowUpDate: null,
    PDFKey: '',
    PDFName: '',
    GrandTotal: 0,
    NetAmount: null,
    GSTAmount: null,
    GSTRateBps: null,
    CreatedAt: now.toISOString(),
    UpdatedAt: now.toISOString(),
    CreatedBy: null,
    UpdatedBy: null,
    DeletedAt: null,
    Version: 0,
  }
}

export function Row({ name, value }: { name: string; value: string | null }) {
  return value ? (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-muted-foreground">{name}</dt>
      <dd className="text-right break-words min-w-0 font-medium">{value}</dd>
    </div>
  ) : null
}

export function Totals({
  value,
}: {
  value: Pick<Quote, 'NetAmount' | 'GSTRateBps' | 'GSTAmount' | 'GrandTotal'> | null
}) {
  return (
    <dl className="space-y-2 rounded-lg bg-accent/60 p-4 tabular-nums" aria-live="polite">
      {value &&
        value.NetAmount !== null &&
        value.GSTRateBps !== null &&
        value.GSTAmount !== null && (
          <>
            <Row name="Net amount" value={money(value.NetAmount)} />
            <Row name={'GST (' + value.GSTRateBps / 100 + '%)'} value={money(value.GSTAmount)} />
          </>
        )}
      <div className="flex items-center justify-between gap-2 text-primary font-semibold flex-wrap">
        <dt>Total amount</dt>
        <dd className="text-xl">{value ? money(value.GrandTotal) : '—'}</dd>
      </div>
    </dl>
  )
}

export function QuotationForm({
  quote,
  replacing,
  busy,
  error,
  onSave,
  onCancel,
}: {
  quote?: Quote
  replacing: boolean
  busy: boolean
  error: string
  onSave: (q: Quote) => void
  onCancel: () => void
}) {
  const [q, set] = useState(() => quote ?? blank())
  const [total, setTotal] = useState(quote ? decimal(quote.GrandTotal) : '')
  const [net, setNet] = useState(q.NetAmount === null ? '' : decimal(q.NetAmount))
  const [gst, setGST] = useState(q.NetAmount !== null)
  const [rate, setRate] = useState(q.GSTRateBps === null ? '' : String(q.GSTRateBps / 100))
  const [validation, setValidation] = useState('')
  const amount = gst ? net : total
  const calculated = price(amount, gst ? rate : null)
  return (
    <form
      onSubmit={(event) => {
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        if (!q.CustomerID) {
          setValidation('Select or create a customer.')
          return
        }
        if (!q.Subject.trim()) {
          setValidation('Enter the quotation subject.')
          return
        }
        if (!calculated) {
          setValidation(
            'Enter a valid amount and, if selected, a GST rate between 0 and 100. Use up to two decimal places.',
          )
          return
        }
        setValidation('')
        onSave({ ...q, ...calculated, Status: replacing && quote ? quote.Status : q.Status })
      }}
    >
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <Card className="space-y-4 p-5 text-sm">
          <h2 className="font-semibold text-base">Quotation details</h2>
          <div className="grid min-w-0 gap-1.5">
            Customer
            <CustomerCombobox
              value={q.CustomerID}
              onChange={(CustomerID) => set({ ...q, CustomerID })}
            />
          </div>
          <label className="grid gap-1.5">
            Subject
            <Input
              required
              placeholder="e.g. 60 MTON gantry crane"
              value={q.Subject}
              onChange={(e) => set({ ...q, Subject: e.target.value })}
            />
          </label>
          <div className="grid grid-cols-1 min-[520px]:grid-cols-2 gap-3">
            <label className="grid gap-1.5 min-w-0">
              Quotation number
              <Input
                required={!!quote}
                placeholder="Auto on save"
                value={q.Number}
                onChange={(e) => set({ ...q, Number: e.target.value })}
              />
            </label>
            <label className="grid gap-1.5 min-w-0">
              Issue date
              <Input
                type="date"
                required
                value={q.IssueDate}
                onChange={(e) => set({ ...q, IssueDate: e.target.value })}
              />
            </label>
          </div>
          <div className="grid gap-1.5">
            Status
            <StatusSelect
              value={replacing && quote ? quote.Status : q.Status}
              disabled={replacing}
              onChange={(Status) => set({ ...q, Status })}
            />
          </div>
          <div className="border-t pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-base">Pricing</h2>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={gst}
                  onCheckedChange={(v) => {
                    if (gst && calculated) setTotal(decimal(calculated.GrandTotal))
                    setGST(v === true)
                  }}
                />
                GST breakdown
              </label>
            </div>
            <div className="flex gap-3">
              <label className="grid gap-1.5 flex-1 min-w-0">
                {gst ? 'Net amount (₹)' : 'Final amount (₹)'}
                <Input
                  required
                  inputMode="decimal"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => (gst ? setNet(e.target.value) : setTotal(e.target.value))}
                />
              </label>
              {gst && (
                <label className="grid gap-1.5 w-24">
                  GST (%)
                  <Input
                    required
                    inputMode="decimal"
                    placeholder="18"
                    value={rate}
                    onChange={(e) => setRate(e.target.value)}
                  />
                </label>
              )}
            </div>
            <Totals value={calculated} />
          </div>
          <details className="border-t pt-4 group">
            <summary className="flex cursor-pointer items-center justify-between font-semibold [&::-webkit-details-marker]:hidden">
              Additional details
              <ChevronDown className="transition-transform group-open:rotate-180" size={16} />
            </summary>
            <div className="grid gap-3 pt-4">
              <div className="grid grid-cols-1 gap-3 min-[520px]:grid-cols-2">
                <label className="grid gap-1.5 min-w-0">
                  Valid until
                  <Input
                    type="date"
                    min={q.IssueDate}
                    value={q.ValidUntil ?? ''}
                    onChange={(e) => set({ ...q, ValidUntil: e.target.value || null })}
                  />
                </label>
                <label className="grid gap-1.5 min-w-0">
                  Follow-up date
                  <Input
                    type="date"
                    value={q.FollowUpDate ?? ''}
                    onChange={(e) => set({ ...q, FollowUpDate: e.target.value || null })}
                  />
                </label>
              </div>
              <label className="grid gap-1.5">
                Category
                <Input
                  value={q.Category ?? ''}
                  placeholder="e.g. Gantry cranes"
                  onChange={(e) => set({ ...q, Category: e.target.value || null })}
                />
              </label>
              <label className="grid gap-1.5">
                Internal notes
                <Textarea
                  value={q.Notes ?? ''}
                  onChange={(e) => set({ ...q, Notes: e.target.value || null })}
                />
              </label>
            </div>
          </details>
        </Card>
        {(validation || error) && (
          <p className="text-destructive break-words" role="alert">
            {validation || error}
          </p>
        )}
        <div className="flex gap-3 justify-end">
          <Button variant="outline" type="button" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit">
            {busy && <Loader2 className="animate-spin" />}
            {quote ? 'Save changes' : 'Save quotation'}
          </Button>
        </div>
      </fieldset>
    </form>
  )
}

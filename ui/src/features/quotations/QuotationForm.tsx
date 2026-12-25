import { useState } from 'react'
import { Check, ChevronDown, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { CustomerCombobox } from '@/shared/components/CustomerCombobox'
import {
  Status,
  type Record as Quote,
} from '../../../bindings/quotierlabs/internal/domain/quotation/models'
import { StatusSelect } from './components/StatusBadge'
import { decimal, money, price } from './pricing'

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
      <dd className="min-w-0 break-words text-right font-medium text-foreground">{value}</dd>
    </div>
  ) : null
}

export function Totals({
  value,
}: {
  value: Pick<Quote, 'NetAmount' | 'GSTRateBps' | 'GSTAmount' | 'GrandTotal'> | null
}) {
  return (
    <dl
      className="ql-surface-tinted space-y-2 !rounded-[8px] p-4 text-[13px] tabular-nums"
      aria-live="polite"
    >
      {value &&
        value.NetAmount !== null &&
        value.GSTRateBps !== null &&
        value.GSTAmount !== null && (
          <>
            <Row name="Net amount" value={money(value.NetAmount)} />
            <Row name={'GST (' + value.GSTRateBps / 100 + '%)'} value={money(value.GSTAmount)} />
          </>
        )}
      <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-primary">
        <dt>Total amount</dt>
        <dd className="text-[20px] font-bold leading-7 tracking-tight">
          {value ? money(value.GrandTotal) : '—'}
        </dd>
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
  formId,
  hideActions = false,
}: {
  quote?: Quote
  replacing: boolean
  busy: boolean
  error: string
  onSave: (q: Quote) => void
  onCancel: () => void
  formId?: string
  hideActions?: boolean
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
      id={formId}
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
        <Card className="space-y-4 p-5 text-[13px]">
          <div className="space-y-1">
            <p className="ql-eyebrow">02 / RECORD</p>
            <h2 className="text-[16px] font-semibold text-foreground">Quotation details</h2>
          </div>

          <div className="grid min-w-0 gap-1.5 font-medium text-foreground">
            Customer
            <CustomerCombobox
              value={q.CustomerID}
              onChange={(CustomerID) => set({ ...q, CustomerID })}
            />
          </div>

          <label className="grid gap-1.5 font-medium text-foreground">
            Subject
            <Input
              required
              placeholder="e.g. 60 MTON gantry crane"
              value={q.Subject}
              onChange={(e) => set({ ...q, Subject: e.target.value })}
            />
          </label>

          <div className="grid grid-cols-1 gap-3 min-[520px]:grid-cols-2">
            <label className="grid min-w-0 gap-1.5 font-medium text-foreground">
              Quotation number
              <Input
                required={!!quote}
                placeholder="Auto on save"
                value={q.Number}
                onChange={(e) => set({ ...q, Number: e.target.value })}
              />
            </label>
            <label className="grid min-w-0 gap-1.5 font-medium text-foreground">
              Issue date
              <Input
                type="date"
                required
                value={q.IssueDate}
                onChange={(e) => set({ ...q, IssueDate: e.target.value })}
              />
            </label>
          </div>

          <div className="grid gap-1.5 font-medium text-foreground">
            Status
            <StatusSelect
              value={replacing && quote ? quote.Status : q.Status}
              disabled={replacing}
              onChange={(Status) => set({ ...q, Status })}
            />
          </div>

          <div className="space-y-3 border-t border-[var(--divider)] pt-4">
            <div className="space-y-1">
              <p className="ql-eyebrow">03 / VALUE</p>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[16px] font-semibold text-foreground">Pricing</h2>
                <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium text-muted-foreground hover:text-foreground">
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
            </div>

            <div className="flex gap-3">
              <label className="grid min-w-0 flex-1 gap-1.5 font-medium text-foreground">
                {gst ? 'Net amount (₹)' : 'Final amount (₹)'}
                <Input
                  required
                  inputMode="decimal"
                  placeholder="0.00"
                  className="tabular-nums"
                  value={amount}
                  onChange={(e) => (gst ? setNet(e.target.value) : setTotal(e.target.value))}
                />
              </label>
              {gst && (
                <label className="grid w-24 shrink-0 gap-1.5 font-medium text-foreground">
                  GST (%)
                  <Input
                    required
                    inputMode="decimal"
                    placeholder="18"
                    className="tabular-nums"
                    value={rate}
                    onChange={(e) => setRate(e.target.value)}
                  />
                </label>
              )}
            </div>

            <Totals value={calculated} />
          </div>

          <details className="group border-t border-[var(--divider)] pt-4">
            <summary className="flex cursor-pointer list-none items-center justify-between text-[14px] font-semibold text-foreground transition-colors hover:text-primary [&::-webkit-details-marker]:hidden">
              Additional details
              <ChevronDown
                size={16}
                aria-hidden="true"
                className="text-muted-foreground transition-transform duration-200 ease-out group-open:rotate-180"
              />
            </summary>
            <div className="grid gap-3 pt-4">
              <div className="grid grid-cols-1 gap-3 min-[520px]:grid-cols-2">
                <label className="grid min-w-0 gap-1.5 font-medium text-foreground">
                  Valid until
                  <Input
                    type="date"
                    min={q.IssueDate}
                    value={q.ValidUntil ?? ''}
                    onChange={(e) => set({ ...q, ValidUntil: e.target.value || null })}
                  />
                </label>
                <label className="grid min-w-0 gap-1.5 font-medium text-foreground">
                  Follow-up date
                  <Input
                    type="date"
                    value={q.FollowUpDate ?? ''}
                    onChange={(e) => set({ ...q, FollowUpDate: e.target.value || null })}
                  />
                </label>
              </div>
              <label className="grid gap-1.5 font-medium text-foreground">
                Category
                <Input
                  value={q.Category ?? ''}
                  placeholder="e.g. Gantry cranes"
                  onChange={(e) => set({ ...q, Category: e.target.value || null })}
                />
              </label>
              <label className="grid gap-1.5 font-medium text-foreground">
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
          <p className="break-words text-[13px] font-medium text-destructive" role="alert">
            {validation || error}
          </p>
        )}

        {!hideActions && (
          <div className="flex justify-end gap-2.5">
            <Button variant="outline" type="button" onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit">
              {busy ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Check aria-hidden="true" />
              )}
              {quote ? 'Save changes' : 'Save quotation'}
            </Button>
          </div>
        )}
      </fieldset>
    </form>
  )
}

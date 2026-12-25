import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Loader2, Pencil, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { DeleteConfirmDialog } from '@/shared/components/DeleteConfirmDialog'
import { useFrontendDiagnostics } from '@/shared/diagnostics/useFrontendDiagnostics'
import { useToast } from '@/hooks/use-toast'
import { errorMessage, isCancelledError } from '@/lib/utils'
import {
  DeletePDFQuotation,
  GetPDFQuotation,
  SavePDFQuotation,
  UpdatePDFQuotation,
} from '../../../bindings/quotierlabs/internal/transport/wails/quotationhandler'
import type { Attachment } from '../../../bindings/quotierlabs/internal/infrastructure/quotationpdf/models'
import type { Record as Quote } from '../../../bindings/quotierlabs/internal/domain/quotation/models'
import { StatusBadge, StatusSelect } from './components/StatusBadge'
import { QuotationPDF } from './components/QuotationPDF'
import { QuotationForm, Row, Totals } from './QuotationForm'
import { calendarDate } from './pricing'

const FORM_ID = 'quotation-form'

export function QuotationPage() {
  const { id } = useParams()
  useFrontendDiagnostics()
  const [quote, setQuote] = useState<Quote>()
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (!id) return
    let active = true
    GetPDFQuotation(id)
      .then((value) => {
        if (!value) throw new Error('Quotation not found')
        if (active) setQuote(value)
      })
      .catch((e) => {
        if (active) setError(String(e))
      })
    return () => {
      active = false
    }
  }, [id, retry])

  return (
    <div className="ql-workspace-stack">
      <Link
        className="inline-flex w-fit items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline"
        to="/quotations"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        Back to quotations
      </Link>
      {error ? (
        <Card className="space-y-4 p-6">
          <p role="alert" className="ql-danger-card px-3.5 py-2.5 text-[13px]">
            Could not load this quotation. {error}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              setError('')
              setRetry((n) => n + 1)
            }}
          >
            Retry
          </Button>
        </Card>
      ) : id && !quote ? (
        <div
          className="flex items-center justify-center gap-2.5 rounded-[12px] border bg-card py-20 text-sm text-muted-foreground"
          role="status"
        >
          <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
          Loading quotation…
        </div>
      ) : (
        <Workspace quote={quote} onSaved={setQuote} />
      )}
    </div>
  )
}

function Workspace({ quote, onSaved }: { quote?: Quote; onSaved: (q: Quote) => void }) {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [editing, setEditing] = useState(!quote)
  const [file, setFile] = useState<Attachment | null>(null)
  const [busy, setBusy] = useState(false)
  const [picking, setPicking] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [pending, setPending] = useState<Quote>()

  async function save(input: Quote, attachment: Attachment | null) {
    if (busy) return
    setBusy(true)
    try {
      const saved = attachment
        ? await SavePDFQuotation(input, attachment)
        : await UpdatePDFQuotation(input)
      if (!saved) throw new Error('Unable to save quotation.')
      toast({ title: quote ? 'Quotation updated' : 'Quotation saved' })
      if (!quote) {
        navigate('/quotations/' + saved.ID, { replace: true })
        return
      }
      onSaved(saved)
      setFile(null)
      setEditing(false)
    } catch (e) {
      if (!isCancelledError(e)) {
        toast({
          title: 'Could not save quotation',
          description: errorMessage(e),
          variant: 'destructive',
        })
      }
    } finally {
      setBusy(false)
      setPending(undefined)
    }
  }

  async function remove() {
    if (!quote) return
    setBusy(true)
    try {
      await DeletePDFQuotation(quote.ID, quote.Version)
      toast({ title: 'Quotation deleted' })
      navigate('/quotations', { replace: true })
    } catch (e) {
      if (!isCancelledError(e)) {
        toast({
          title: 'Could not delete quotation',
          description: errorMessage(e),
          variant: 'destructive',
        })
      }
    } finally {
      setBusy(false)
      setDeleting(false)
    }
  }

  function cancel() {
    if (!quote) {
      navigate('/quotations')
      return
    }
    setEditing(false)
    setFile(null)
  }

  const eyebrow = quote ? (editing ? 'EDIT RECORD' : 'QUOTATION RECORD') : 'CREATE RECORD'
  const title = quote ? (
    editing ? (
      `Edit ${quote.Number}`
    ) : (
      <span className="inline-flex flex-wrap items-center gap-2.5">
        <span className="break-all">{quote.Number}</span>
        <StatusBadge status={quote.Status} />
      </span>
    )
  ) : (
    'New quotation'
  )
  const subtitle = quote ? quote.Subject : 'Add a PDF and enter the details shown on the quotation.'

  return (
    <>
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        subtitle={subtitle}
        actions={
          quote && !editing ? (
            <>
              <Button
                variant="outline"
                disabled={busy}
                className="text-destructive hover:text-destructive"
                onClick={() => setDeleting(true)}
              >
                <Trash2 aria-hidden="true" />
                Delete
              </Button>
              <Button
                disabled={busy}
                onClick={() => {
                  setEditing(true)
                }}
              >
                <Pencil aria-hidden="true" />
                Edit details
              </Button>
            </>
          ) : undefined
        }
      />

      <div className="grid items-start gap-[18px] min-[950px]:grid-cols-[minmax(0,1.65fr)_minmax(360px,420px)]">
        <div className="min-w-0 min-[950px]:sticky min-[950px]:top-0">
          <QuotationPDF
            key={quote?.PDFKey}
            quote={quote}
            file={file}
            editing={editing}
            busy={busy}
            onPick={setFile}
            onPicking={setPicking}
          />
        </div>

        <div className="min-w-0 space-y-4">
          {editing ? (
            <QuotationForm
              quote={quote}
              replacing={Boolean(quote && file)}
              busy={busy || picking}
              error=""
              formId={FORM_ID}
              hideActions
              onCancel={cancel}
              onSave={(input) => {
                if (!quote && !file) {
                  toast({
                    title: 'Choose a PDF first',
                    description: 'Select or drop a quotation PDF before saving.',
                    variant: 'destructive',
                  })
                  return
                }
                if (quote && file) {
                  setPending(input)
                  return
                }
                void save(input, file)
              }}
            />
          ) : (
            quote && (
              <>
                <Card className="space-y-5 p-5">
                  <div className="space-y-3">
                    <p className="ql-eyebrow">RECORD SUMMARY</p>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-[16px] font-semibold text-foreground">
                        Quotation details
                      </h2>
                      <div className="min-w-[140px]">
                        <StatusSelect
                          disabled={busy}
                          value={quote.Status}
                          onChange={(Status) => save({ ...quote, Status }, null)}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-[var(--divider)] pt-4">
                    <dl className="space-y-3 text-[13px]">
                      <Row name="Customer" value={quote.CustomerName} />
                      <Row name="Issue date" value={calendarDate(quote.IssueDate)} />
                      <Row
                        name="Valid until"
                        value={quote.ValidUntil && calendarDate(quote.ValidUntil)}
                      />
                      <Row
                        name="Follow-up"
                        value={quote.FollowUpDate && calendarDate(quote.FollowUpDate)}
                      />
                      <Row name="Category" value={quote.Category} />
                    </dl>
                  </div>

                  <Totals value={quote} />

                  {quote.Notes && (
                    <div className="border-t border-[var(--divider)] pt-4">
                      <h3 className="mb-2 text-[13px] font-semibold text-foreground">
                        Internal notes
                      </h3>
                      <p className="whitespace-pre-wrap break-words text-[13px] leading-5 text-muted-foreground">
                        {quote.Notes}
                      </p>
                    </div>
                  )}
                </Card>
              </>
            )
          )}
        </div>
      </div>

      {editing && (
        <div className="sticky bottom-0 z-10 mt-2 flex items-center justify-end gap-2.5 rounded-[12px] border border-border bg-[var(--sidebar)] px-4 py-3 shadow-[var(--shadow-floating)]">
          <Button type="button" variant="outline" disabled={busy || picking} onClick={cancel}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} disabled={busy || picking}>
            {busy || picking ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Check aria-hidden="true" />
            )}
            {quote ? 'Save changes' : 'Save quotation'}
          </Button>
        </div>
      )}

      <DeleteConfirmDialog
        open={deleting}
        title="Delete quotation?"
        description={
          'This removes ' +
          quote?.Number +
          ' and its saved PDF. Your original file stays on your device.'
        }
        deleting={busy}
        onOpenChange={(open) => {
          if (!open && !busy) setDeleting(false)
        }}
        onConfirm={remove}
      />

      <Dialog
        open={!!pending}
        onOpenChange={(open) => {
          if (!open && !busy) setPending(undefined)
        }}
      >
        <DialogContent className="ql-dialog-surface max-w-[440px] gap-5 p-6">
          <DialogHeader className="space-y-1.5 text-left">
            <DialogTitle>Replace quotation PDF?</DialogTitle>
            <DialogDescription className="break-words">
              Save {file?.name} and the updated details for {quote?.Number}. The previous PDF will
              be removed from this quotation.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2.5 sm:space-x-0">
            <Button variant="outline" disabled={busy} onClick={() => setPending(undefined)}>
              Cancel
            </Button>
            <Button disabled={busy} onClick={() => pending && save(pending, file)}>
              Replace PDF
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

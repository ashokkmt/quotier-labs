import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogDescription,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { DeleteConfirmDialog } from '@/shared/components/DeleteConfirmDialog'
import { useFrontendDiagnostics } from '@/shared/diagnostics/useFrontendDiagnostics'
import { useToast } from '@/hooks/use-toast'
import {
  GetPDFQuotation,
  SavePDFQuotation,
  UpdatePDFQuotation,
  DeletePDFQuotation,
} from '../../../bindings/quotierlabs/internal/transport/wails/quotationhandler'
import type { Attachment } from '../../../bindings/quotierlabs/internal/infrastructure/quotationpdf/models'
import type { Record as Quote } from '../../../bindings/quotierlabs/internal/domain/quotation/models'
import { StatusSelect, StatusBadge } from './components/StatusBadge'
import { QuotationPDF } from './components/QuotationPDF'
import { QuotationForm, Row, Totals } from './QuotationForm'
import { calendarDate } from './pricing'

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
    <div className="pb-10">
      <Link
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary"
        to="/quotations"
      >
        <ArrowLeft size={16} />
        Quotations
      </Link>
      {error ? (
        <Card className="p-6 space-y-4">
          <p role="alert">Could not load this quotation. {error}</p>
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
        <p role="status">Loading quotation…</p>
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
  const [error, setError] = useState('')

  async function save(input: Quote, attachment: Attachment | null) {
    if (busy) return
    setBusy(true)
    setError('')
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
      setError(String(e))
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
      setError(String(e))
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
    setError('')
  }
  return (
    <>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-heading break-all">
              {quote ? (editing ? 'Edit ' + quote.Number : quote.Number) : 'New quotation'}
            </h1>
            {quote && <StatusBadge status={quote.Status} />}
          </div>
          <p className="mt-1 break-words text-muted-foreground">
            {quote ? quote.Subject : 'Add a PDF and enter the details shown on the quotation.'}
          </p>
        </div>
        {quote && !editing && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={busy}
              className="text-destructive"
              onClick={() => setDeleting(true)}
            >
              <Trash2 />
              Delete
            </Button>
            <Button
              disabled={busy}
              onClick={() => {
                setError('')
                setEditing(true)
              }}
            >
              <Pencil />
              Edit details
            </Button>
          </div>
        )}
      </header>
      <div className="grid items-start gap-5 min-[950px]:grid-cols-[minmax(0,1.25fr)_minmax(360px,1fr)]">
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
              error={error}
              onCancel={cancel}
              onSave={(input) => {
                if (!quote && !file) {
                  setError('Choose a PDF before saving.')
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
                {error && (
                  <p role="alert" className="text-destructive">
                    {error}
                  </p>
                )}
                <Card className="p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-semibold text-base">Quotation details</h2>
                    <div>
                      <StatusSelect
                        disabled={busy}
                        value={quote.Status}
                        onChange={(Status) => save({ ...quote, Status }, null)}
                      />
                    </div>
                  </div>
                  <dl className="space-y-3">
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
                  <Totals value={quote} />
                  {quote.Notes && (
                    <div className="border-t pt-4">
                      <h3 className="text-sm font-semibold mb-2">Internal notes</h3>
                      <p className="whitespace-pre-wrap break-words text-muted-foreground">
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
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Replace quotation PDF?</DialogTitle>
            <DialogDescription className="break-words">
              Save {file?.name} and the updated details for {quote?.Number}. The previous PDF will
              be removed from this quotation.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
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

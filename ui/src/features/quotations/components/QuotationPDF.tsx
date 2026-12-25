import { useEffect, useRef, useState } from 'react'
import {
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Printer,
  Replace,
  UploadCloud,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DownloadQuotationPDF,
  OpenQuotationPDF,
  PrintQuotationPDF,
  ReadQuotationPDF,
  SelectQuotationPDF,
} from '../../../../bindings/quotierlabs/internal/transport/wails/quotationhandler'
import type { Attachment } from '../../../../bindings/quotierlabs/internal/infrastructure/quotationpdf/models'
import type { Record as Quote } from '../../../../bindings/quotierlabs/internal/domain/quotation/models'
import { errorMessage, isCancelledError } from '@/lib/utils'
import { useToast } from '@/hooks/use-toast'

async function dropped(files: FileList): Promise<Attachment> {
  const file = files[0]
  if (files.length !== 1 || !file.name.toLowerCase().endsWith('.pdf')) {
    throw new Error('Drop one PDF file.')
  }
  if (file.size > 25 * 1024 * 1024) throw new Error('Select a PDF up to 25 MiB.')
  if ((await file.slice(0, 5).text()) !== '%PDF-') throw new Error('This file is not a PDF.')
  const reader = new FileReader()
  return new Promise((resolve, reject) => {
    reader.onload = () => resolve({ name: file.name, data: String(reader.result).split(',')[1] })
    reader.onerror = () => reject(new Error('Could not read the file.'))
    reader.readAsDataURL(file)
  })
}

function Preview({ data }: { data: string }) {
  const preview = useRef<HTMLObjectElement>(null)
  useEffect(() => {
    const raw = atob(data)
    const bytes = new Uint8Array(raw.length)
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
    const src = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
    if (preview.current) preview.current.data = src + '#view=FitH'
    return () => URL.revokeObjectURL(src)
  }, [data])
  return (
    <div className="bg-[var(--field)] p-3 sm:p-4">
      <div className="overflow-hidden rounded-[8px] border border-[var(--divider)] bg-card">
        <object
          ref={preview}
          type="application/pdf"
          aria-label="Quotation PDF preview"
          className="block h-[clamp(380px,calc(100vh-280px),960px)] w-full"
        >
          <p className="p-6 text-[13px] text-muted-foreground">
            Preview unavailable in this viewer. Open the PDF in your system viewer after saving.
          </p>
        </object>
      </div>
    </div>
  )
}

export function QuotationPDF({
  quote,
  file,
  onPick,
  onPicking,
  busy,
  editing,
}: {
  quote?: Quote
  file: Attachment | null
  onPicking: (picking: boolean) => void
  onPick: (file: Attachment | null) => void
  busy: boolean
  editing: boolean
}) {
  const [saved, setSaved] = useState<Attachment | null>(null)
  const [loading, setLoading] = useState(Boolean(quote))
  const [drag, setDrag] = useState(false)
  const [working, setWorking] = useState(false)
  const { toast } = useToast()
  const id = quote?.ID

  useEffect(() => {
    if (!id) return
    let active = true
    ReadQuotationPDF(id)
      .then((value) => {
        if (active) setSaved(value)
      })
      .catch(() => {
        if (active) setSaved(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id, quote?.PDFKey])

  async function run(action: () => Promise<unknown>, failureTitle = 'PDF action failed') {
    setWorking(true)
    try {
      await action()
    } catch (e) {
      if (!isCancelledError(e)) {
        toast({
          title: failureTitle,
          description: errorMessage(e),
          variant: 'destructive',
        })
      }
    } finally {
      setWorking(false)
    }
  }

  const disabled = busy || working
  const pick = async (files?: FileList) => {
    onPicking(true)
    await run(async () => {
      const next = files ? await dropped(files) : await SelectQuotationPDF()
      if (next) onPick(next)
    }, 'Could not select PDF')
    onPicking(false)
  }

  const current = file ?? saved
  const hasFile = Boolean(quote || file)
  const fileName = file?.name ?? quote?.PDFName

  return (
    <Card className="min-w-0 overflow-hidden bg-card">
      <div className="space-y-2 border-b border-[var(--divider)] px-5 py-4">
        {editing && <p className="ql-eyebrow">01 / ATTACHMENT</p>}
        <div className="flex items-center gap-3">
          <div className="ql-icon-tile ql-icon-tile-md">
            <FileText className="size-[18px]" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-semibold leading-5 text-foreground">Quotation PDF</h2>
            {hasFile && fileName ? (
              <p className="truncate text-[12px] text-muted-foreground" title={fileName}>
                {editing ? fileName : `Attached PDF · ${fileName}`}
              </p>
            ) : null}
          </div>
          {file && (
            <Button
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={() => {
                onPick(null)
              }}
            >
              Undo
            </Button>
          )}
        </div>
      </div>

      {editing && (
        <div className="p-4">
          <button
            type="button"
            disabled={disabled}
            className={
              'flex w-full items-center justify-center !rounded-[12px] border border-dashed bg-[var(--field)] transition-colors hover:border-primary hover:bg-[var(--surface-tinted)] focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 ' +
              (drag ? 'border-primary bg-[var(--surface-tinted)] ' : 'border-border ') +
              (hasFile ? 'flex-wrap gap-2 px-4 py-3' : 'min-h-72 flex-col gap-3 p-6')
            }
            onClick={() => pick()}
            onDragOver={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDrag(false)
              if (!disabled) {
                const files = e.dataTransfer.files
                void pick(files)
              }
            }}
          >
            {hasFile ? (
              <>
                <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-primary">
                  {working ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Replace size={16} aria-hidden="true" />
                  )}
                  Replace PDF
                </span>
                <span className="text-[12px] text-muted-foreground">
                  Or drop a PDF here · Up to 25 MB
                </span>
              </>
            ) : (
              <>
                <span className="ql-icon-tile ql-icon-tile-md">
                  {working ? (
                    <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                  ) : (
                    <UploadCloud className="size-5" aria-hidden="true" />
                  )}
                </span>
                <span className="text-[14px] font-semibold text-primary">Choose PDF</span>
                <span className="text-[12px] text-muted-foreground">
                  Or drop a PDF here · Up to 25 MB
                </span>
              </>
            )}
          </button>
        </div>
      )}

      {quote && !editing && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--divider)] px-4 py-3">
          <Button
            size="sm"
            variant="outline"
            disabled={disabled || !saved}
            onClick={() => run(() => OpenQuotationPDF(quote.ID))}
          >
            <ExternalLink aria-hidden="true" />
            Open PDF
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-primary hover:bg-[var(--icon-tile)] hover:text-primary"
            disabled={disabled || !saved}
            onClick={() =>
              run(async () => {
                if (await DownloadQuotationPDF(quote.ID)) toast({ title: 'PDF downloaded' })
              })
            }
          >
            <Download aria-hidden="true" />
            Download
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-primary hover:bg-[var(--icon-tile)] hover:text-primary"
            disabled={disabled || !saved}
            onClick={() => run(() => PrintQuotationPDF(quote.ID))}
          >
            <Printer aria-hidden="true" />
            Print
          </Button>
        </div>
      )}

      {current?.data ? (
        <Preview data={current.data} />
      ) : loading ? (
        <div
          role="status"
          className="flex items-center justify-center gap-2 p-8 text-[13px] text-muted-foreground"
        >
          <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
          Loading PDF…
        </div>
      ) : quote ? (
        <p role="alert" className="ql-danger-card m-4 p-4 text-[13px]">
          The saved PDF is missing or damaged. Replace it or restore a verified backup.
        </p>
      ) : null}
    </Card>
  )
}

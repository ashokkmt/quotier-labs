import { useEffect, useRef, useState } from 'react'
import {
  FileText,
  UploadCloud,
  Loader2,
  Replace,
  ExternalLink,
  Printer,
  Download,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  SelectQuotationPDF,
  ReadQuotationPDF,
  OpenQuotationPDF,
  DownloadQuotationPDF,
  PrintQuotationPDF,
} from '../../../../bindings/quotierlabs/internal/transport/wails/quotationhandler'
import type { Attachment } from '../../../../bindings/quotierlabs/internal/infrastructure/quotationpdf/models'
import type { Record as Quote } from '../../../../bindings/quotierlabs/internal/domain/quotation/models'
import { useToast } from '@/hooks/use-toast'

async function dropped(files: FileList): Promise<Attachment> {
  const file = files[0]
  if (files.length !== 1 || !file.name.toLowerCase().endsWith('.pdf'))
    throw new Error('Drop one PDF file.')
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
    <object
      ref={preview}
      type="application/pdf"
      aria-label="Quotation PDF preview"
      className="block w-full h-[clamp(380px,calc(100vh-247px),960px)]"
    >
      <p className="p-6 text-muted-foreground">
        Preview unavailable in this viewer. Open the PDF in your system viewer after saving.
      </p>
    </object>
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
  const [error, setError] = useState('')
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
  async function run(action: () => Promise<unknown>) {
    setWorking(true)
    setError('')
    try {
      await action()
    } catch (e) {
      setError(String(e))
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
    })
    onPicking(false)
  }
  const current = file ?? saved
  return (
    <Card className="min-w-0 overflow-hidden">
      <div className="flex items-center gap-3 border-b px-5 py-4">
        <FileText className="size-9 shrink-0 rounded-lg bg-accent p-2 text-primary" />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">Quotation PDF</h2>
          {quote || file ? (
            <p
              className="truncate text-xs text-muted-foreground"
              title={file?.name ?? quote?.PDFName}
            >
              {file?.name ?? quote?.PDFName}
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
              setError('')
            }}
          >
            Undo
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="p-4 text-destructive break-words">
          {error}
        </p>
      )}
      {editing && (
        <div className="p-4">
          <button
            type="button"
            disabled={disabled}
            className={
              'flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-primary/50 transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring ' +
              (drag ? 'bg-accent ' : 'bg-background/50 ') +
              (quote || file ? 'px-3 py-3' : 'min-h-72 p-6')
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
            <span className="flex items-center gap-2 text-primary font-semibold">
              {working ? (
                <Loader2 className="size-4 animate-spin" />
              ) : quote || file ? (
                <Replace size={16} />
              ) : (
                <UploadCloud size={22} />
              )}
              {quote || file ? 'Replace PDF' : 'Choose PDF'}
            </span>
            <span className="text-xs text-muted-foreground">or drop a PDF here · Up to 25 MiB</span>
          </button>
        </div>
      )}
      {quote && !editing && (
        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          <Button
            size="sm"
            variant="outline"
            disabled={disabled || !saved}
            onClick={() => run(() => OpenQuotationPDF(quote.ID))}
          >
            <ExternalLink />
            Open PDF
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={disabled || !saved}
            onClick={() =>
              run(async () => {
                if (await DownloadQuotationPDF(quote.ID)) toast({ title: 'PDF downloaded' })
              })
            }
          >
            <Download />
            Download
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={disabled || !saved}
            onClick={() => run(() => PrintQuotationPDF(quote.ID))}
          >
            <Printer />
            Print
          </Button>
        </div>
      )}
      {current?.data ? (
        <Preview data={current.data} />
      ) : loading ? (
        <p role="status" className="p-6 text-muted-foreground">
          Loading PDF…
        </p>
      ) : quote ? (
        <p role="alert" className="p-6 text-destructive">
          The saved PDF is missing or damaged. Replace it or restore a verified backup.
        </p>
      ) : null}
    </Card>
  )
}

import { useEffect, useState } from 'react'
import { Image as ImageIcon, PenTool, Trash2, Upload } from 'lucide-react'
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { errorMessage, isCancelledError } from '@/lib/utils'
import {
  GetImageDataURI,
  SelectImage,
} from '../../../../bindings/quotierlabs/internal/transport/wails/companyhandler'

function formatAssetLabel(value: string): string {
  const cleaned = value.startsWith('asset:') ? value.slice('asset:'.length) : value
  const parts = cleaned.split(/[\\/]/)
  const fileName = parts[parts.length - 1] || cleaned
  if (fileName.length > 22) {
    const extIdx = fileName.lastIndexOf('.')
    const ext = extIdx >= 0 ? fileName.slice(extIdx) : ''
    return `${fileName.slice(0, 10)}…${ext}`
  }
  return fileName
}

function ImageDropZone({
  value,
  label,
  buttonLabel,
  alt,
  onSelect,
  onRemove,
}: {
  value?: string
  label: string
  buttonLabel: string
  alt: string
  onSelect: () => void
  onRemove: () => void
}) {
  const [preview, setPreview] = useState<{ value: string; uri: string }>({ value: '', uri: '' })
  const previewUri = value && preview.value === value ? preview.uri : ''

  useEffect(() => {
    let active = true
    if (!value) return
    GetImageDataURI(value)
      .then((uri) => {
        if (active) setPreview({ value, uri: uri || '' })
      })
      .catch(() => {
        if (active) setPreview({ value, uri: '' })
      })
    return () => {
      active = false
    }
  }, [value])

  if (value) {
    return (
      <div className="flex h-full flex-col justify-between gap-3 rounded-[12px] border border-dashed border-[var(--control-border)] bg-[var(--field)] p-4">
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="grid h-16 w-full place-items-center overflow-hidden rounded-[8px] border bg-card">
            {previewUri ? (
              <img src={previewUri} alt={alt} className="h-full w-full object-contain p-1.5" />
            ) : (
              <ImageIcon className="text-muted-foreground" size={20} aria-hidden="true" />
            )}
          </div>
          <p className="max-w-full truncate text-[12.5px] font-semibold text-foreground">
            {formatAssetLabel(value)}
          </p>
        </div>
        <div className="flex items-center justify-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onSelect}>
            Change
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-destructive hover:bg-[var(--danger-surface)] hover:text-[var(--danger-fg)]"
            onClick={onRemove}
          >
            <Trash2 size={14} aria-hidden="true" />
            Remove
          </Button>
        </div>
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-[12px] border border-dashed border-[var(--control-border)] bg-[var(--field)] px-4 py-7 text-center transition-colors hover:border-primary/60 hover:bg-[color-mix(in_srgb,var(--surface-tinted)_50%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="ql-icon-tile ql-icon-tile-onb" aria-hidden="true">
        <Upload size={18} strokeWidth={1.8} />
      </span>
      <span className="text-[13.5px] font-semibold text-foreground">{buttonLabel}</span>
      <span className="text-[12px] text-muted-foreground">PNG, JPG, or WebP</span>
      <span className="sr-only">{label}</span>
    </button>
  )
}

export function StepSignature({ form }: any) {
  const { toast } = useToast()

  const handleUpload = async (field: any, title: string) => {
    try {
      const path = await SelectImage(title)
      if (path) {
        field.onChange(path)
      }
    } catch (err: any) {
      if (!isCancelledError(err)) {
        toast({
          title: 'Could not upload image',
          description: errorMessage(err),
          variant: 'destructive',
        })
      }
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          control={form.control}
          name="signatureUrl"
          render={({ field }) => (
            <FormItem className="flex flex-col space-y-2">
              <FormLabel>Authorized Signature</FormLabel>
              <FormControl>
                <div className="flex-1">
                  <ImageDropZone
                    value={field.value}
                    label="Authorized Signature"
                    buttonLabel="Choose a signature"
                    alt="Authorized signature preview"
                    onSelect={() => handleUpload(field, 'Select Signature Image')}
                    onRemove={() => {
                      field.onChange('')
                    }}
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="stampUrl"
          render={({ field }) => (
            <FormItem className="flex flex-col space-y-2">
              <FormLabel>Company Stamp</FormLabel>
              <FormControl>
                <div className="flex-1">
                  <ImageDropZone
                    value={field.value}
                    label="Company Stamp"
                    buttonLabel="Choose a stamp"
                    alt="Company stamp preview"
                    onSelect={() => handleUpload(field, 'Select Stamp Image')}
                    onRemove={() => {
                      field.onChange('')
                    }}
                  />
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <aside className="ql-surface-tinted flex items-start gap-3 p-4">
        <span className="ql-icon-tile ql-icon-tile-sm mt-0.5" aria-hidden="true">
          <PenTool size={15} strokeWidth={1.9} />
        </span>
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold leading-5 text-foreground">Add a sign-off</h3>
          <p className="mt-0.5 text-[12.5px] leading-[18px] text-[var(--muted-onboarding)]">
            Your signature and stamp appear in the authorized signatory block of generated quotation
            PDFs. Both are optional.
          </p>
        </div>
      </aside>
    </div>
  )
}

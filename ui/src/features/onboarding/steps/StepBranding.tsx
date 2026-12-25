import { useEffect, useState } from 'react'
import { Image as ImageIcon, Trash2, Upload } from 'lucide-react'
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
  if (fileName.length > 28) {
    const extIdx = fileName.lastIndexOf('.')
    const ext = extIdx >= 0 ? fileName.slice(extIdx) : ''
    return `${fileName.slice(0, 12)}…${ext}`
  }
  return fileName
}

export function StepBranding({ form }: any) {
  const { toast } = useToast()
  const logoValue = form.watch('logoUrl') as string | undefined
  const [preview, setPreview] = useState<{ value: string; uri: string }>({ value: '', uri: '' })
  const previewUri = logoValue && preview.value === logoValue ? preview.uri : ''

  useEffect(() => {
    let active = true
    if (!logoValue) return
    GetImageDataURI(logoValue)
      .then((uri) => {
        if (active) setPreview({ value: logoValue, uri: uri || '' })
      })
      .catch(() => {
        if (active) setPreview({ value: logoValue, uri: '' })
      })
    return () => {
      active = false
    }
  }, [logoValue])

  const handleUpload = async (field: any) => {
    try {
      const path = await SelectImage('Select Company Logo')
      if (path) {
        field.onChange(path)
      }
    } catch (err: any) {
      if (!isCancelledError(err)) {
        toast({
          title: 'Could not upload logo',
          description: errorMessage(err),
          variant: 'destructive',
        })
      }
    }
  }

  return (
    <div className="space-y-4">
      <FormField
        control={form.control}
        name="logoUrl"
        render={({ field }) => (
          <FormItem>
            <FormLabel className="sr-only">Company Logo</FormLabel>
            <FormControl>
              {field.value ? (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-dashed border-[var(--control-border)] bg-[var(--field)] p-4">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-[10px] border bg-card">
                      {previewUri ? (
                        <img
                          src={previewUri}
                          alt="Company logo preview"
                          className="h-full w-full object-contain p-1"
                        />
                      ) : (
                        <ImageIcon className="text-muted-foreground" size={20} aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-foreground">
                        {formatAssetLabel(field.value)}
                      </p>
                      <p className="text-[12px] text-muted-foreground">Logo ready for quotations</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleUpload(field)}
                    >
                      Change
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:bg-[var(--danger-surface)] hover:text-[var(--danger-fg)]"
                      onClick={() => {
                        field.onChange('')
                      }}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Remove
                    </Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleUpload(field)}
                  className="flex w-full flex-col items-center justify-center gap-2 rounded-[12px] border border-dashed border-[var(--control-border)] bg-[var(--field)] px-5 py-8 text-center transition-colors hover:border-primary/60 hover:bg-[color-mix(in_srgb,var(--surface-tinted)_50%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="ql-icon-tile ql-icon-tile-onb" aria-hidden="true">
                    <Upload size={18} strokeWidth={1.8} />
                  </span>
                  <span className="text-[14px] font-semibold text-foreground">
                    Choose a company logo
                  </span>
                  <span className="text-[12px] text-muted-foreground">
                    PNG, JPG, or WebP · up to 5 MB
                  </span>
                </button>
              )}
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <aside className="ql-surface-tinted flex items-start gap-3 p-4">
        <span className="ql-icon-tile ql-icon-tile-sm mt-0.5" aria-hidden="true">
          <ImageIcon size={15} strokeWidth={1.9} />
        </span>
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold leading-5 text-foreground">
            Where your logo appears
          </h3>
          <p className="mt-0.5 text-[12.5px] leading-[18px] text-[var(--muted-onboarding)]">
            Your logo is displayed in the header of every generated quotation PDF. You can update or
            remove it anytime later.
          </p>
        </div>
      </aside>
    </div>
  )
}

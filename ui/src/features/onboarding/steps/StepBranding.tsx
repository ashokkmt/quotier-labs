import type { UseFormReturn } from 'react-hook-form'
import type { OnboardingData } from '../schemas/onboarding-schema'
import { CompanyLogo } from '../../company/CompanyLogo'
import { Image as ImageIcon, Trash2, Upload } from 'lucide-react'
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { errorMessage, isCancelledError } from '@/lib/utils'
import { SelectImage } from '../../../../bindings/quotierlabs/internal/transport/wails/companyhandler'

export function StepBranding({
  form,
  profile = false,
}: {
  form: UseFormReturn<OnboardingData>
  profile?: boolean
}) {
  const { toast } = useToast()
  const handleUpload = async (field: { onChange: (value: string) => void }) => {
    try {
      const path = await SelectImage('Select Company Logo')
      if (path) {
        field.onChange(path)
      }
    } catch (err) {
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
              {profile || field.value ? (
                <div className="flex flex-wrap items-center gap-4">
                  <div className="grid size-20 shrink-0 place-items-center rounded-full border bg-muted">
                    <CompanyLogo logoValue={field.value}>
                      <ImageIcon className="text-muted-foreground" size={24} aria-hidden="true" />
                    </CompanyLogo>
                  </div>
                  <div className="mr-auto">
                    <p className="text-sm font-medium">Company logo</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      PNG, JPG, or WebP · up to 5 MB
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={form.formState.isSubmitting}
                    onClick={() => handleUpload(field)}
                  >
                    <Upload size={14} aria-hidden="true" />
                    {field.value ? 'Replace logo' : 'Upload logo'}
                  </Button>
                  {field.value && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={form.formState.isSubmitting}
                      className="text-destructive"
                      onClick={() => field.onChange('')}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Remove
                    </Button>
                  )}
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

      {!profile && (
        <aside className="ql-surface-tinted flex items-start gap-3 p-4">
          <span className="ql-icon-tile ql-icon-tile-sm mt-0.5" aria-hidden="true">
            <ImageIcon size={15} strokeWidth={1.9} />
          </span>
          <div className="min-w-0">
            <h3 className="text-[13px] font-semibold leading-5 text-foreground">
              Where your logo appears
            </h3>
            <p className="mt-0.5 text-[12.5px] leading-[18px] text-[var(--muted-onboarding)]">
              Your logo is displayed in the header of every generated quotation PDF. You can update
              or remove it anytime later.
            </p>
          </div>
        </aside>
      )}
    </div>
  )
}

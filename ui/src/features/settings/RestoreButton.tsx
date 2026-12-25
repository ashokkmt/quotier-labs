import { useState } from 'react'
import { FileArchive, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { errorMessage, isCancelledError } from '@/lib/utils'
import {
  RestoreBackup,
  ValidateBackup,
} from '../../../bindings/quotierlabs/internal/transport/wails/backuphandler'
import type * as backup from '../../../bindings/quotierlabs/internal/domain/backup/models'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export function RestoreButton({
  loading,
  setLoading,
  setup = false,
}: {
  loading: boolean
  setLoading: (value: boolean) => void
  setup?: boolean
}) {
  const { toast } = useToast()
  const [setupDialogOpen, setSetupDialogOpen] = useState(false)
  const [restoreCandidate, setRestoreCandidate] = useState<backup.ValidationResult | null>(null)

  const handleValidate = async () => {
    setLoading(true)
    try {
      const validation = await ValidateBackup()
      if (!validation) return

      if (!validation.is_valid) {
        toast({ title: 'Invalid Backup', description: validation.error, variant: 'destructive' })
        return
      }

      setRestoreCandidate(validation)
    } catch (err: any) {
      if (!isCancelledError(err)) {
        toast({
          title: 'Restore Failed',
          description: errorMessage(err),
          variant: 'destructive',
        })
      }
    } finally {
      setLoading(false)
    }
  }

  const handleTriggerClick = () => {
    if (setup) {
      setRestoreCandidate(null)
      setSetupDialogOpen(true)
    } else {
      void handleValidate()
    }
  }

  const handleDialogOpenChange = (open: boolean) => {
    if (open || loading) return
    setSetupDialogOpen(false)
    setRestoreCandidate(null)
  }

  const confirmRestore = async () => {
    if (!restoreCandidate?.info?.path) return
    setLoading(true)
    try {
      await RestoreBackup(restoreCandidate.info.path)
    } catch (err: any) {
      if (!isCancelledError(err)) {
        toast({
          title: 'Restore failed',
          description: errorMessage(err),
          variant: 'destructive',
        })
      }
      setLoading(false)
      setRestoreCandidate(null)
      setSetupDialogOpen(false)
    }
  }

  const isDialogOpen = setup ? setupDialogOpen : Boolean(restoreCandidate)

  return (
    <>
      <Button
        type="button"
        variant={setup ? 'ghost' : 'outline'}
        size={setup ? 'sm' : 'default'}
        onClick={handleTriggerClick}
        disabled={loading}
        className={
          setup
            ? 'h-auto px-2.5 py-1.5 text-[13px] font-semibold text-primary hover:bg-accent/60 hover:text-primary'
            : 'w-full border-[var(--danger-border)] bg-[var(--danger-surface)] text-[var(--danger-fg)] hover:bg-[color-mix(in_srgb,var(--danger-surface)_80%,transparent)] hover:text-[var(--danger-fg)]'
        }
      >
        {setup ? 'Restore from backup' : 'Restore from File'}
      </Button>

      <Dialog open={isDialogOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="ql-restore-dialog max-w-[456px] gap-5 rounded-[16px] p-6">
          {!restoreCandidate ? (
            <>
              <DialogHeader className="space-y-1.5 text-left">
                <DialogTitle className="text-[20px] font-bold tracking-tight">
                  Restore from backup
                </DialogTitle>
                <DialogDescription className="text-[13px] leading-[19px]">
                  Select a Quotier Labs backup archive to restore your company data, quotations, and
                  images.
                </DialogDescription>
              </DialogHeader>

              <button
                type="button"
                disabled={loading}
                onClick={() => void handleValidate()}
                className="flex w-full flex-col items-center justify-center gap-2.5 rounded-[12px] border border-dashed border-[var(--control-border)] bg-[var(--field)] px-5 py-8 text-center transition-colors hover:border-primary/60 hover:bg-[color-mix(in_srgb,var(--surface-tinted)_50%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="ql-icon-tile ql-icon-tile-onb" aria-hidden="true">
                  <Upload size={18} strokeWidth={1.8} />
                </span>
                <span className="text-[14px] font-semibold text-foreground">
                  {loading ? 'Checking backup…' : 'Choose a backup file'}
                </span>
                <span className="text-[12px] text-muted-foreground">
                  Quotier Labs ZIP archive (.zip)
                </span>
              </button>

              <DialogFooter className="pt-1">
                <Button
                  type="button"
                  variant="outline"
                  disabled={loading}
                  onClick={() => handleDialogOpenChange(false)}
                >
                  Cancel
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader className="space-y-1.5 text-left">
                <DialogTitle className="text-[20px] font-bold tracking-tight">
                  Restore this backup?
                </DialogTitle>
                <DialogDescription className="text-[13px] leading-[19px]">
                  This replaces local records, quotation PDFs and managed images. Quotier Labs will
                  close. Reopen it to use the restored data.
                </DialogDescription>
              </DialogHeader>

              <div className="ql-surface-tinted flex items-start gap-3 p-4 text-sm">
                <span className="ql-icon-tile ql-icon-tile-sm mt-0.5" aria-hidden="true">
                  <FileArchive size={15} strokeWidth={1.9} />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">
                    {restoreCandidate?.info?.metadata.company_name}
                  </p>
                  <p className="mt-1 text-[12.5px] text-[var(--muted-onboarding)]">
                    Created{' '}
                    {restoreCandidate?.info?.metadata.created_at
                      ? new Date(restoreCandidate.info.metadata.created_at).toLocaleString()
                      : 'on an unknown date'}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-[var(--muted-onboarding)]">
                    {restoreCandidate?.info?.metadata.quotation_count} quotations · App version{' '}
                    {restoreCandidate?.info?.metadata.app_version}
                  </p>
                </div>
              </div>

              <DialogFooter className="pt-1">
                <Button
                  type="button"
                  variant="outline"
                  disabled={loading}
                  onClick={() => handleDialogOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={loading}
                  onClick={confirmRestore}
                >
                  {loading ? 'Restoring…' : 'Restore and close'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

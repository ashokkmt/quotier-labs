import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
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
  const [restoreCandidate, setRestoreCandidate] = useState<backup.ValidationResult | null>(null)
  const handleRestore = async () => {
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
      if (err.message !== 'restore cancelled') {
        toast({ title: 'Restore Failed', description: err.toString(), variant: 'destructive' })
      }
    } finally {
      setLoading(false)
    }
  }

  const confirmRestore = async () => {
    if (!restoreCandidate?.info?.path) return
    setLoading(true)
    try {
      await RestoreBackup(restoreCandidate.info.path)
    } catch (err: any) {
      toast({ title: 'Restore failed', description: err.toString(), variant: 'destructive' })
      setLoading(false)
      setRestoreCandidate(null)
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={handleRestore}
        disabled={loading}
        className={
          setup
            ? ''
            : 'w-full border-destructive/60 bg-destructive/10 text-destructive hover:bg-destructive/20 hover:text-destructive'
        }
      >
        {setup ? 'Restore from backup' : 'Restore from File'}
      </Button>
      <Dialog
        open={Boolean(restoreCandidate)}
        onOpenChange={(open) => !open && !loading && setRestoreCandidate(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restore this backup?</DialogTitle>
            <DialogDescription>
              This replaces local records, quotation PDFs and managed images. Quotier Labs will
              close. Reopen it to use the restored data.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border bg-muted/30 p-4 text-sm">
            <p className="font-medium">{restoreCandidate?.info?.metadata.company_name}</p>
            <p className="mt-1 text-muted-foreground">
              Created{' '}
              {restoreCandidate?.info?.metadata.created_at
                ? new Date(restoreCandidate.info.metadata.created_at).toLocaleString()
                : 'on an unknown date'}
            </p>
            <p className="mt-1 text-muted-foreground">
              {restoreCandidate?.info?.metadata.quotation_count} quotations · App version{' '}
              {restoreCandidate?.info?.metadata.app_version}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={loading} onClick={() => setRestoreCandidate(null)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={loading} onClick={confirmRestore}>
              {loading ? 'Restoring…' : 'Restore and close'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export function DeleteConfirmDialog({
  open,
  title,
  description,
  deleting = false,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  title: string
  description: string
  deleting?: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="ql-dialog-surface max-w-[440px] gap-5 p-6">
        <DialogHeader className="space-y-3 text-left">
          <div className="ql-danger-card inline-flex size-9 shrink-0 items-center justify-center rounded-[8px]">
            <Trash2 className="size-[18px]" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </div>
        </DialogHeader>
        <DialogFooter className="gap-2.5 sm:space-x-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={onConfirm} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

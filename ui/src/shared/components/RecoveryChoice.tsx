import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog'

export function RecoveryChoice({
  onRestore,
  onDiscard,
}: {
  onRestore: () => void
  onDiscard: () => void
}) {
  return (
    <Dialog open>
      <DialogContent className="bg-popover text-popover-foreground">
        <DialogTitle>Restore unsaved changes?</DialogTitle>
        <DialogDescription>
          A newer local copy was found. Restoring it will resume autosave. Discarding it opens the
          saved version.
        </DialogDescription>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onDiscard}>
            Discard changes
          </Button>
          <Button onClick={onRestore}>Restore changes</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

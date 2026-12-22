import { DatabaseBackup } from 'lucide-react'
export function StepBackup() {
  return (
    <div className="rounded-xl border bg-background p-5">
      <DatabaseBackup className="text-primary mb-3" />
      <h3 className="text-base font-semibold mb-2">Back up your quotations</h3>
      <p className="text-muted-foreground">
        Your data is stored on this device. After setup, open Settings and choose a private backup
        folder under Data &amp; backup.
      </p>
    </div>
  )
}

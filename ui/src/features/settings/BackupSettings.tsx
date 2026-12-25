import type { AutoBackupSettings } from '../../../bindings/quotierlabs/internal/application/backup/models'
import { useEffect, useState } from 'react'
import { Download, FileArchive, FolderOpen, Info, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { errorMessage, isCancelledError } from '@/lib/utils'
import {
  CreateBackup,
  ExportQuotations,
  ExportCustomers,
  ChooseAutoBackupDirectory,
  DisableAutoBackup,
  GetAutoBackupSettings,
} from '../../../bindings/quotierlabs/internal/transport/wails/backuphandler'
import { RestoreButton } from './RestoreButton'

export function BackupSettings() {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [automatic, setAutomatic] = useState<AutoBackupSettings | null>(null)

  useEffect(() => {
    GetAutoBackupSettings()
      .then(setAutomatic)
      .catch(() =>
        setAutomatic({ enabled: false, directory: '', last_status: '', last_backup_utc: '' }),
      )
  }, [])

  const handleBackup = async () => {
    setLoading(true)
    try {
      const info = await CreateBackup()
      if (info) {
        toast({ title: 'Backup Created', description: `Saved to ${info.path}` })
      }
    } catch (err: any) {
      if (!isCancelledError(err)) {
        toast({
          title: 'Backup Failed',
          description: errorMessage(err),
          variant: 'destructive',
        })
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <section
      className="ql-backup !mt-0 overflow-hidden rounded-[12px] border border-border bg-[var(--surface-card)]"
      aria-labelledby="backup-heading"
    >
      <div className="border-b border-[var(--divider)] !px-[24px] !py-[20px]">
        <div className="flex items-center gap-3">
          <span className="ql-icon-tile size-[38px] rounded-[8px]" aria-hidden="true">
            <FileArchive className="h-[19px] w-[19px]" />
          </span>
          <h2 id="backup-heading" className="font-semibold text-foreground">
            Data &amp; backup
          </h2>
        </div>
        <p className="!ml-[50px] mt-1 text-sm text-muted-foreground">
          Manage your data, create manual backups, or restore from a previous backup archive.
        </p>
      </div>

      <div className="grid gap-4 !px-[24px] !py-[20px] md:grid-cols-2">
        <div className="flex flex-col justify-between gap-4 rounded-[10px] border border-border bg-[var(--surface-card)] p-[16px]">
          <div className="space-y-2.5">
            <Download className="h-5 w-5 text-[var(--icon-tile-fg)]" aria-hidden="true" />
            <h3 className="font-semibold text-foreground">Create Backup</h3>
            <p className="text-sm text-muted-foreground">
              Creates a complete, verifiable ZIP archive containing your database and application
              data.
            </p>
          </div>
          <Button
            onClick={handleBackup}
            disabled={loading}
            className="h-[42px] w-full rounded-[8px] text-[13px] font-semibold"
          >
            Backup Now
          </Button>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-[10px] border border-border bg-[var(--surface-card)] p-[16px]">
          <div className="space-y-2.5">
            <Upload className="h-5 w-5 text-[var(--danger-fg)]" aria-hidden="true" />
            <h3 className="font-semibold text-foreground">Restore Data</h3>
            <p className="text-sm text-muted-foreground">
              Restore from a ZIP archive.{' '}
              <strong className="font-semibold text-[var(--danger-fg)]">
                This replaces all current data.
              </strong>
            </p>
          </div>
          <div className="[&_button]:h-[42px] [&_button]:w-full [&_button]:rounded-[8px] [&_button]:text-[13px] [&_button]:font-semibold">
            <RestoreButton loading={loading} setLoading={setLoading} />
          </div>
        </div>
      </div>

      <div className="ql-export border-t border-[var(--divider)] !px-[24px] !py-[20px]">
        <h3 className="font-semibold text-foreground">Export Data (CSV)</h3>
        <p className="text-sm text-muted-foreground">
          Export your data to CSV format for external use.
        </p>
        <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-3">
          <Button
            variant="outline"
            className="h-[36px] min-h-[36px] rounded-[8px] px-[12px] text-[13px] font-semibold"
            onClick={async () => {
              try {
                const res = await ExportQuotations()
                if (res && res.success)
                  toast({ title: 'Exported', description: `Saved to ${res.path}` })
              } catch (e: any) {
                if (!isCancelledError(e))
                  toast({
                    title: 'Export failed',
                    description: errorMessage(e),
                    variant: 'destructive',
                  })
              }
            }}
          >
            Export Quotations
          </Button>
          <Button
            variant="outline"
            className="h-[36px] min-h-[36px] rounded-[8px] px-[12px] text-[13px] font-semibold"
            onClick={async () => {
              try {
                const res = await ExportCustomers()
                if (res && res.success)
                  toast({ title: 'Exported', description: `Saved to ${res.path}` })
              } catch (e: any) {
                if (!isCancelledError(e))
                  toast({
                    title: 'Export failed',
                    description: errorMessage(e),
                    variant: 'destructive',
                  })
              }
            }}
          >
            Export Customers
          </Button>
        </div>
      </div>

      <div className="space-y-3 border-t border-[var(--divider)] !px-[24px] !py-[20px]">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-semibold text-foreground">Automatic backup</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Create a verified backup every hour while Quotier Labs is running.
            </p>
          </div>
          {automatic?.enabled ? (
            <Button
              variant="outline"
              className="h-[36px] min-h-[36px] rounded-[8px] px-[12px] text-[13px] font-semibold"
              onClick={async () => {
                await DisableAutoBackup()
                setAutomatic({ ...automatic, enabled: false })
              }}
            >
              Turn off
            </Button>
          ) : (
            <Button
              variant="outline"
              className="h-[36px] min-h-[36px] rounded-[8px] px-[12px] text-[13px] font-semibold"
              onClick={async () => {
                try {
                  setAutomatic(await ChooseAutoBackupDirectory())
                } catch (error) {
                  if (!isCancelledError(error))
                    toast({
                      title: 'Could not configure backup',
                      description: errorMessage(error),
                      variant: 'destructive',
                    })
                }
              }}
            >
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
              Choose folder
            </Button>
          )}
        </div>
        {automatic?.enabled && (
          <div className="space-y-2">
            <p
              className="break-all rounded-[8px] border border-border bg-[var(--field)] px-3 py-2 text-xs text-muted-foreground"
              title={automatic.directory}
            >
              {automatic.directory}
            </p>
            {automatic.last_status === 'failed' && (
              <p role="status" className="text-xs text-[var(--danger-fg)]">
                Backup paused or failed—check that this folder is available and writable.
              </p>
            )}
            {automatic.last_status === 'ok' && automatic.last_backup_utc && (
              <p className="text-xs text-muted-foreground">
                Last successful backup {new Date(automatic.last_backup_utc).toLocaleString()}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-[var(--divider)] !px-[24px] !py-[20px]">
        <div className="flex items-start gap-2.5 rounded-[8px] border border-border bg-[var(--field)] px-[14px] py-[10px] text-[12px] text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--icon-tile-fg)]" aria-hidden="true" />
          <span>
            Backups contain your database, quotation PDFs and managed images. Choose a private
            location because the archive is unencrypted.
          </span>
        </div>
      </div>
    </section>
  )
}

import { ArrowLeft, FileText, Pencil, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export function PreviewHeader({
  name,
  backLabel,
  onBack,
  onEdit,
  actions,
  leaving = false,
}: {
  name: string
  backLabel: string
  onBack: () => void
  onEdit?: () => void
  actions?: React.ReactNode
  leaving?: boolean
}) {
  return (
    <header className="relative z-30 grid shrink-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 border-b bg-background min-h-[68px] p-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label={backLabel}
          onClick={onBack}
          disabled={leaving}
          className="h-9 w-9 shrink-0"
        >
          {leaving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ArrowLeft className="h-4 w-4" />
          )}
        </Button>
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <FileText className="hidden sm:block size-8 shrink-0 rounded-lg bg-accent text-primary p-2" />
        <Input
          aria-label="Document name"
          readOnly
          value={name}

          className="min-w-0 flex-1 max-w-60 font-semibold border-transparent bg-transparent text-base"
        />
        <span className="ml-auto hidden md:inline text-sm text-muted-foreground">
          Read-only preview
        </span>
        {actions}
        {onEdit && (
          <Button onClick={onEdit} aria-label="Edit">
            <Pencil size={16} />
            <span className="hidden sm:inline ml-2">Edit</span>
          </Button>
        )}
      </div>
    </header>
  )
}

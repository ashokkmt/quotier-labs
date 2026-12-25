import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { Status } from '../../../../bindings/quotierlabs/internal/domain/quotation/models'

const statuses = [
  Status.StatusDraft,
  Status.StatusSent,
  Status.StatusAccepted,
  Status.StatusRejected,
  Status.StatusCancelled,
]

function label(value: string) {
  return value[0] + value.slice(1).toLowerCase()
}

const statusStyles: Record<string, string> = {
  [Status.StatusDraft]: 'border-[var(--divider)] bg-[var(--table-header)] text-muted-foreground',
  [Status.StatusSent]: 'border-transparent bg-[var(--icon-tile)] text-[var(--nav-active-fg)]',
  [Status.StatusAccepted]:
    'border-transparent bg-[#146b56]/[0.12] text-[#146b56] dark:bg-[#8bd9c4]/15 dark:text-[#8bd9c4]',
  [Status.StatusRejected]:
    'border-transparent bg-[#b62b38]/[0.12] text-[#b62b38] dark:bg-[#ffb0af]/15 dark:text-[#ffb0af]',
  [Status.StatusCancelled]: 'border-[var(--divider)] bg-transparent text-muted-foreground',
}

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        'whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-semibold',
        statusStyles[status] ?? statusStyles[Status.StatusDraft],
        className,
      )}
    >
      {label(status)}
    </Badge>
  )
}

export function StatusSelect({
  value,
  onChange,
  all,
  disabled,
}: {
  value: Status
  onChange: (value: Status) => void
  all?: boolean
  disabled?: boolean
}) {
  return (
    <Select
      value={value || 'ALL'}
      disabled={disabled}
      onValueChange={(value) => onChange(statuses.find((s) => s === value) ?? Status.$zero)}
    >
      <SelectTrigger className="min-w-32" aria-label="Status">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {all && <SelectItem value="ALL">All statuses</SelectItem>}
        {statuses.map((s) => (
          <SelectItem key={s} value={s}>
            {label(s)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

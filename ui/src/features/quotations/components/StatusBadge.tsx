import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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
export function StatusBadge({ status }: { status: Status }) {
  return (
    <Badge
      variant={
        status === Status.StatusRejected
          ? 'destructive'
          : status === Status.StatusSent
            ? 'default'
            : 'secondary'
      }
      className={
        status === Status.StatusAccepted
          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
          : ''
      }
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

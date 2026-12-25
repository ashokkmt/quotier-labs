import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'

interface EmptyStateProps {
  icon: ReactNode
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
}

export function EmptyState({ icon, title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center rounded-[12px] border border-dashed border-[var(--divider)] bg-card p-8 text-center">
      <div className="ql-icon-tile mb-4 size-12 rounded-[12px] text-[var(--icon-tile-fg)]">
        {icon}
      </div>
      <h3 className="mb-2 text-[18px] font-semibold leading-6 text-foreground">{title}</h3>
      <p className="mb-6 max-w-sm text-[14px] leading-5 text-muted-foreground">{description}</p>
      {actionLabel && onAction && <Button onClick={onAction}>{actionLabel}</Button>}
    </div>
  )
}

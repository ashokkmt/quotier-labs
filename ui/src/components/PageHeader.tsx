import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface PageHeaderProps {
  eyebrow?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  className?: string
}

export function PageHeader({ eyebrow, title, subtitle, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        'ql-page-header flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between',
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow && <p className="ql-eyebrow mb-1">{eyebrow}</p>}
        <h1 className="text-[26px] font-bold leading-[34px] tracking-[-0.7px] text-foreground sm:text-[32px] sm:leading-[44px]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1.5 text-[14px] leading-[22px] text-muted-foreground">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  )
}

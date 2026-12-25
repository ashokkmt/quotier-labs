import { AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface ErrorStateProps {
  title?: string
  message: string
  onRetry?: () => void
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[12px] border border-border bg-card p-8 text-center">
      <div className="ql-danger-card mb-4 inline-flex size-12 items-center justify-center rounded-[12px]">
        <AlertCircle className="size-6" aria-hidden="true" />
      </div>
      <h3 className="mb-2 text-[18px] font-semibold leading-6 text-foreground">{title}</h3>
      <p className="mb-6 max-w-sm text-[14px] leading-5 text-muted-foreground">{message}</p>
      {onRetry && (
        <Button onClick={onRetry} variant="outline">
          Try Again
        </Button>
      )}
    </div>
  )
}

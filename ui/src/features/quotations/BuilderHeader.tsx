import { useState } from 'react'
import { ArrowLeft, FileText, Eye, FilePlus2, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CustomerCombobox } from '../../shared/components/CustomerCombobox'

export function BuilderHeader({
  quotation,
  onBack,
  onToggleReadOnly,
  onCustomerChange,
  onExpectedTotalChange,
  onFinalize,
  onSaveAsTemplate,
}: any) {
  if (!quotation) return null

  const customerControl = (
    <CustomerCombobox value={quotation.customer_id} onChange={onCustomerChange} />
  )
  const amountControl = (
    <ExpectedTotalInput value={quotation.expected_total} onCommit={onExpectedTotalChange} />
  )

  return (
    <header className="sticky top-0 z-30 grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b bg-background min-h-[68px] p-3 sm:px-6">
      <div className="flex min-w-0 items-center gap-1 sm:gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={onBack}
          className="h-9 w-9 shrink-0"
          aria-label="Back"
        >
          <ArrowLeft className="h-4 w-4" />
        </Button>

        <FileText className="hidden sm:block size-8 p-2 bg-accent text-primary rounded-lg shrink-0" />
        <h2
          className="hidden min-w-0 max-w-36 truncate text-sm font-bold sm:block lg:max-w-48 lg:text-base"
          title={quotation.number || 'Draft'}
        >
          {quotation.number || 'Draft'}
        </h2>
        <div className="ml-auto hidden min-w-0 w-[390px] items-center gap-2 min-[940px]:flex">
          <div className="min-w-48 max-w-[300px] flex-1">{customerControl}</div>
          {amountControl}
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-end gap-1 sm:gap-2">
        <Button
          variant="outline"
          size="sm"
          aria-label="Save as template"
          title="Save as template"
          onClick={onSaveAsTemplate}
        >
          <FilePlus2 size={16} />
          <span className="hidden 2xl:inline">Save as template</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-label="Preview"
          title="Preview"
          onClick={onToggleReadOnly}
        >
          <Eye size={16} />
          <span className="hidden lg:inline">Preview</span>
        </Button>
        <Button size="sm" aria-label="Finalize" title="Finalize" onClick={onFinalize}>
          <Lock size={16} />
          <span className="hidden lg:inline">Finalize</span>
        </Button>
      </div>
      <div className="col-span-2 flex min-w-0 gap-2 min-[940px]:hidden">
        <div className="min-w-0 flex-1">{customerControl}</div>
        {amountControl}
      </div>
    </header>
  )
}

function ExpectedTotalInput({
  value,
  onCommit,
}: {
  value?: number | null
  onCommit: (value: number | null) => void | Promise<void>
}) {
  const formatted = value == null ? '' : (value / 100).toFixed(2)
  const [draft, setDraft] = useState(formatted)

  const commit = () => {
    const trimmed = draft.trim()
    if (!trimmed) {
      if (value != null) void onCommit(null)
      return
    }
    const parsed = Number(trimmed)
    if (!Number.isFinite(parsed) || parsed < 0) {
      setDraft(formatted)
      return
    }
    const minorUnits = Math.round(parsed * 100)
    setDraft((minorUnits / 100).toFixed(2))
    if (minorUnits !== value) void onCommit(minorUnits)
  }

  return (
    <div className="relative w-40 shrink-0">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
        ₹
      </span>
      <Input
        aria-label="Expected quotation total"
        inputMode="decimal"
        placeholder="Expected total"
        className="pl-7 tabular-nums"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
          if (event.key === 'Escape') {
            setDraft(formatted)
            event.currentTarget.blur()
          }
        }}
      />
    </div>
  )
}

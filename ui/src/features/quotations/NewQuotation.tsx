import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { FilePlus2, LayoutTemplate } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { CreateQuotationDraft } from '../../../bindings/quotierlabs/internal/transport/wails/quotationhandler'
import { ListTemplates } from '../../../bindings/quotierlabs/internal/transport/wails/templatehandler'

export function NewQuotation() {
  const navigate = useNavigate()
  const [templates, setTemplates] = useState<any[]>([])
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  useEffect(() => {
    ListTemplates()
      .then(items => setTemplates(items ?? []))
      .catch(() => setError('Could not load templates. Please retry.'))
  }, [])
  const create = async (template_id?: string) => {
    setCreating(true)
    setError('')
    try {
      const q = await CreateQuotationDraft({
        template_id: template_id || '',
      })
      if (!q) throw new Error('Quotation creation failed')
      navigate(`/quotations/${q.id}/edit`, { replace: true })
    } catch {
      setError('Could not create the quotation. Your data was not changed.')
    } finally {
      setCreating(false)
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !creating) navigate('/quotations', { replace: true })
      }}
    >
      <DialogContent className="flex flex-col min-w-0 w-[calc(100%-2rem)] max-w-[760px] gap-5 rounded-2xl p-5 sm:p-7 sm:rounded-2xl">
        <div className="pr-6">
          <DialogTitle className="text-2xl font-bold mb-1">New Quotation</DialogTitle>
          <DialogDescription>
            Choose a starting point. You can add and edit everything later.
          </DialogDescription>
        </div>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <div className="grid auto-rows-max min-h-0 overflow-y-auto gap-4 md:grid-cols-2">
          <Card className="min-w-0 space-y-3 p-4 min-h-48 md:sticky md:top-0 md:self-start md:min-h-[242px]">
            <h2 className="font-semibold text-base flex gap-2.5 items-center">
              <FilePlus2 className="size-9 rounded-lg bg-background p-2 text-primary" />
              Start From Scratch
            </h2>
            <p className="text-sm text-muted-foreground">
              Start with a clean A4 document and add quotation text, tables, and images.
            </p>
            <Button className="w-full sm:w-auto" onClick={() => create()} disabled={creating}>
              Create Empty Draft
            </Button>
          </Card>
          <Card className="min-w-0 space-y-3 p-4 min-h-48 md:min-h-[242px]">
            <h2 className="font-semibold text-base flex gap-2.5 items-center">
              <LayoutTemplate className="size-9 rounded-lg bg-background p-2 text-primary" />
              Use Existing Template
            </h2>
            {templates.length === 0 ? (
              <p className="text-sm text-muted-foreground">No templates available.</p>
            ) : (
              templates.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 border-b py-2">
                  <span className="min-w-0 truncate">{t.name}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => create(t.id)}
                    disabled={creating}
                  >
                    Use
                  </Button>
                </div>
              ))
            )}
          </Card>
        </div>
        <Button
          variant="secondary"
          disabled={creating}
          className="shrink-0 text-primary h-11"
          onClick={() => navigate('/quotations', { replace: true })}
        >
          Cancel
        </Button>
      </DialogContent>
    </Dialog>
  )
}

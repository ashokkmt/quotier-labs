import { RecoveryChoice } from '@/shared/components/RecoveryChoice'
import { PreviewHeader } from '@/builder/v6/PreviewHeader'
import { useState, useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import {
  GetQuotation,
  SaveQuotationDocument,
  UpdateQuotationCustomer,
  UpdateQuotationExpectedTotal,
  SaveAsTemplate,
} from '../../../bindings/quotierlabs/internal/transport/wails/quotationhandler'
import { GetDocumentLayoutDiagnostics } from '../../../bindings/quotierlabs/internal/transport/wails/documenthandler'
import { BuilderHeader } from './BuilderHeader'
import { V6BuilderEngine, type V6Document } from '../../builder'
import { ExportActions } from './components/ExportActions'
import { useAutosave, useSerialSave } from '@/shared/hooks/useAutosave'
import { useRecovery } from '@/shared/hooks/useRecovery'
import { useNavigationGuard } from '../../shared/hooks/useNavigationGuard'
import { SaveIndicator } from './components/SaveIndicator'
import { useFrontendDiagnostics } from '../../shared/diagnostics/useFrontendDiagnostics'
import { FinalizeQuotation } from '../../../bindings/quotierlabs/internal/transport/wails/quotationhandler'

export function QuotationBuilder({
  quotationId,
  onBack,
}: {
  quotationId: string
  onBack: () => void
}) {
  const [quotation, setQuotation] = useState<any>(null)
  const [document, setDocument] = useState<V6Document | null>(null)
  const [dirty, setDirty] = useState(false)
  const [loading, setLoading] = useState(true)

  const [readOnly, setReadOnly] = useState(false)
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false)
  const [templateName, setTemplateName] = useState('')
  const [finalizeDialogOpen, setFinalizeDialogOpen] = useState(false)
  const [actionBusy, setActionBusy] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const { toast } = useToast()
  useFrontendDiagnostics(!readOnly && !loading)

  const { clearRecovery, checkRecovery, pending, choose } = useRecovery(
    quotationId,
    document,
    dirty && !readOnly,
  )
  useNavigationGuard(dirty)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const res = await GetQuotation(quotationId)
        if (!res) throw new Error('Quotation unavailable')
        if (cancelled) return
        setQuotation(res)
        if (res.document) {
          const raw = JSON.parse(res.document)
          if (raw?.schema_version !== 6) {
            throw new Error('This quotation uses an unsupported document format.')
          }
          // Never replace persisted content silently with a local checkpoint.
          // A stale checkpoint previously made an existing quotation appear empty.
          if (res.status === 'DRAFT') await checkRecovery(raw, res.updated_at)
          if (cancelled) return
          setDocument(raw)
          setDirty(false)
        }
        if (res.status !== 'DRAFT') setReadOnly(true)
      } catch (err: any) {
        toast({
          title: 'Failed to load quotation',
          description: err.toString(),
          variant: 'destructive',
        })
        onBack()
      } finally {
        setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quotationId])

  const persistDocument = async (docToSave: any) => {
    if (!docToSave) return
    const res = await SaveQuotationDocument({
      id: quotationId,
      document: JSON.stringify(docToSave),
    })
    setQuotation(res)
    clearRecovery(docToSave)
    return res
  }
  const executeSave = useSerialSave(persistDocument)

  const handleFinalize = async () => {
    setActionBusy(true)
    try {
      await executeSave(document)
      setDirty(false)
      const res = await FinalizeQuotation(quotationId)
      setQuotation(res)
      setReadOnly(true)
      setFinalizeDialogOpen(false)
      toast({ title: 'Quotation Finalized' })
    } catch (err: any) {
      toast({ title: 'Failed to finalize', description: err.toString(), variant: 'destructive' })
    } finally {
      setActionBusy(false)
    }
  }

  const { saveState, lastSaved } = useAutosave(
    document,
    dirty,
    executeSave,
    () => setDirty(false),
    800,
  )

  const handleCustomerChange = async (customerId: string) => {
    try {
      const res = await UpdateQuotationCustomer({
        id: quotationId,
        customer_id: customerId,
      })
      setQuotation(res)
      toast({ title: 'Customer updated' })
    } catch (err: any) {
      toast({
        title: 'Failed to update customer',
        description: err.toString(),
        variant: 'destructive',
      })
    }
  }

  const handleExpectedTotalChange = async (expectedTotal: number | null) => {
    try {
      const res = await UpdateQuotationExpectedTotal({
        id: quotationId,
        expected_total: expectedTotal,
      } as any)
      setQuotation(res)
    } catch (err: any) {
      toast({
        title: 'Failed to save expected total',
        description: err.toString(),
        variant: 'destructive',
      })
    }
  }

  const handleBack = async () => {
    if (leaving) return
    if (!dirty) {
      onBack()
      return
    }
    setLeaving(true)
    try {
      await executeSave(document)
      setDirty(false)
      onBack()
    } catch (error) {
      toast({
        title: 'Could not leave quotation',
        description: `Your latest changes could not be saved. ${String(error)}`,
        variant: 'destructive',
      })
      setLeaving(false)
    }
  }

  const handleSaveAsTemplate = async () => {
    const name = templateName.trim()
    if (!name) return
    setActionBusy(true)
    try {
      await executeSave(document)
      await SaveAsTemplate({ quotation_id: quotationId, name })
      setTemplateDialogOpen(false)
      setTemplateName('')
      toast({ title: 'Template saved', description: 'The quotation structure is now reusable.' })
    } catch (err: any) {
      toast({ title: 'Could not save template', description: String(err), variant: 'destructive' })
    } finally {
      setActionBusy(false)
    }
  }

  if (pending)
    return (
      <RecoveryChoice
        onRestore={() => {
          setDocument(pending)
          setDirty(true)
          choose(true)
        }}
        onDiscard={() => choose(false)}
      />
    )
  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full min-h-0 bg-muted/20">
      {readOnly ? (
        <PreviewHeader
          name={quotation.number || 'Draft'}
          backLabel="Back to quotations"
          onBack={handleBack}
          leaving={leaving}
          onEdit={quotation.status === 'DRAFT' ? () => setReadOnly(false) : undefined}
          actions={
            quotation.status !== 'DRAFT' && (
              <ExportActions
                companyId={quotation.company_id}
                quotationId={quotation.id}
                status={quotation.status}
              />
            )
          }
        />
      ) : (
        <BuilderHeader
          quotation={quotation}
          onBack={() => void handleBack()}
          onToggleReadOnly={() => setReadOnly(true)}
          onCustomerChange={handleCustomerChange}
          onExpectedTotalChange={handleExpectedTotalChange}
          onFinalize={() => setFinalizeDialogOpen(true)}
          onSaveAsTemplate={() => {
            setTemplateName(`${quotation.number || 'Quotation'} template`)
            setTemplateDialogOpen(true)
          }}
        />
      )}

      <div className="min-h-0 flex flex-1 overflow-hidden">
        <div className="min-h-0 flex-1 overflow-hidden">
          {document ? (
            <V6BuilderEngine
              preview={readOnly}
              saveIndicator={
                <SaveIndicator
                  state={saveState}
                  lastSaved={
                    quotation.status === 'DRAFT' && lastSaved
                      ? lastSaved
                      : new Date(quotation.updated_at)
                  }
                />
              }
              document={document as V6Document}
              exportName={quotation.number || 'quotation'}
              quotationContext={quotation}
              prepareExport={quotation.status === 'DRAFT' ? executeSave : undefined}
              onChange={(newDoc) => {
                setDocument(newDoc)
                setDirty(true)
              }}
              resolvePageMap={async (doc) =>
                GetDocumentLayoutDiagnostics(
                  quotation.company_id,
                  quotation.id,
                  JSON.stringify(doc),
                ) as any
              }
            />
          ) : null}
        </div>
      </div>
      <Dialog open={templateDialogOpen} onOpenChange={setTemplateDialogOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>Save as template</DialogTitle>
            <DialogDescription>
              Save the current quotation layout as a reusable template. Customer and quotation
              records remain independent.
            </DialogDescription>
          </DialogHeader>
          <label className="space-y-2 text-sm font-medium">
            Template name
            <Input
              autoFocus
              value={templateName}
              maxLength={120}
              onChange={(event) => setTemplateName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && templateName.trim() && !actionBusy)
                  void handleSaveAsTemplate()
              }}
            />
          </label>
          <DialogFooter className="gap-2 sm:space-x-0">
            <Button
              variant="outline"
              onClick={() => setTemplateDialogOpen(false)}
              disabled={actionBusy}
            >
              Cancel
            </Button>
            <Button
              onClick={() => void handleSaveAsTemplate()}
              disabled={!templateName.trim() || actionBusy}
            >
              {actionBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save template
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={finalizeDialogOpen} onOpenChange={setFinalizeDialogOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>Finalize quotation?</DialogTitle>
            <DialogDescription>
              Finalizing creates immutable document and company/customer snapshots. The quotation
              will become read-only.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:space-x-0">
            <Button
              variant="outline"
              onClick={() => setFinalizeDialogOpen(false)}
              disabled={actionBusy}
            >
              Cancel
            </Button>
            <Button onClick={() => void handleFinalize()} disabled={actionBusy}>
              {actionBusy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Finalize
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

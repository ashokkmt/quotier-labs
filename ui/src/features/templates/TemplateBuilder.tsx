import { RecoveryChoice } from '@/shared/components/RecoveryChoice'
import { GetDocumentLayoutDiagnostics } from '../../../bindings/quotierlabs/internal/transport/wails/documenthandler'
import { PreviewHeader } from '@/builder/v6/PreviewHeader'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu'
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, MoreHorizontal, FileText, Eye, Save, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useToast } from '@/hooks/use-toast'
import { GetTemplate, UpdateTemplate } from '../../../bindings/quotierlabs/internal/transport/wails/templatehandler'
import { V6BuilderEngine, createBlankV6Document, type V6Document } from '../../builder'
import { useAutosave, useSerialSave } from '@/shared/hooks/useAutosave'
import { useRecovery } from '@/shared/hooks/useRecovery'
import { useNavigationGuard } from '../../shared/hooks/useNavigationGuard'
import { SaveIndicator } from '../quotations/components/SaveIndicator'

export function TemplateBuilder({
  templateId,
  onBack,
}: {
  templateId: string
  onBack: () => void
}) {
  const [document, setDocument] = useState<V6Document>(() => createBlankV6Document())
  const [preview, setPreview] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const { toast } = useToast()

  const { clearRecovery, checkRecovery, pending, choose } = useRecovery(templateId, document, dirty)
  useNavigationGuard(dirty)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')
    const load = async () => {
      try {
        const res = await withTimeout(GetTemplate(templateId), 8000)
        if (!res) throw new Error('Template unavailable')
        if (cancelled) return
        setName(res.name)
        setDescription(res.description || '')
        const raw = res.layout || JSON.stringify(createBlankV6Document())
        const parsed = JSON.parse(raw)
        if (parsed?.schema_version !== 6) {
          throw new Error('This template uses an unsupported document format.')
        }
        await checkRecovery(parsed, res.updated_at)
        if (!cancelled) setDocument(parsed)
      } catch (err) {
        if (cancelled) return
        setLoadError(String(err))
        toast({
          title: 'Failed to load template',
          description: String(err),
          variant: 'destructive',
        })
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateId, loadAttempt])

  const autosavePayload = useMemo(
    () => ({ document, name, description }),
    [description, document, name],
  )

  const persistTemplate = async (payload: typeof autosavePayload) => {
    const docToSave = payload.document
    if (!docToSave) return
    await UpdateTemplate({
      id: templateId,
      name: payload.name,
      description: payload.description,
      layout: JSON.stringify(docToSave),
    })
    clearRecovery(docToSave)
  }
  const save = useSerialSave(persistTemplate)

  const { saveState, lastSaved, forceSave } = useAutosave(
    autosavePayload,
    dirty,
    save,
    () => setDirty(false),
    800,
  )

  const handleBack = async () => {
    if (leaving) return
    if (!dirty) {
      onBack()
      return
    }
    setLeaving(true)
    try {
      await withTimeout(save(autosavePayload), 8000)
      setDirty(false)
      onBack()
    } catch (err) {
      toast({
        title: 'Could not leave template',
        description: `Your latest changes could not be saved. ${String(err)}`,
        variant: 'destructive',
      })
      setLeaving(false)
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
  if (loading)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6" role="status">
        <Loader2 className="h-8 w-8 animate-spin" />
        <p className="text-sm text-muted-foreground">Loading template…</p>
      </div>
    )
  if (loadError)
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="w-full max-w-md space-y-4 rounded-lg border bg-card p-6 text-center">
          <h1 className="text-xl font-semibold">Template could not be opened</h1>
          <p role="alert" className="text-sm text-muted-foreground">
            {loadError}
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
            <Button variant="outline" onClick={onBack}>
              Back to templates
            </Button>
            <Button onClick={() => setLoadAttempt((attempt) => attempt + 1)}>Retry</Button>
          </div>
        </div>
      </div>
    )
  return (
    <div className="h-full min-h-0 flex flex-col">
      {preview ? (
        <PreviewHeader
          name={name}
          backLabel="Back to templates"
          onBack={handleBack}
          leaving={leaving}
          onEdit={() => setPreview(false)}
        />
      ) : (
        <header className="relative z-30 grid shrink-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 border-b bg-background min-h-[68px] p-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Back to templates"
              onClick={() => void handleBack()}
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
              aria-label="Template name"

              value={name}
              onChange={(event) => {
                setName(event.target.value)
                setDirty(true)
              }}
              className="min-w-0 flex-1 max-w-60 font-semibold border-transparent bg-transparent text-base"
            />
            <Button
              className="ml-auto"
              variant="outline"
              onClick={() => setPreview(true)}
              aria-label="Preview"
            >
              <Eye size={16} />
              <span className="hidden sm:inline ml-2">Preview</span>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon" variant="outline" aria-label="More template actions">
                  <MoreHorizontal size={16} />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  disabled={saveState === 'Saving…'}
                  onSelect={() => void forceSave()}
                >
                  <Save size={16} className="mr-2" />
                  Save template
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
      )}
      <div className="min-h-0 flex-1 relative overflow-hidden">
        <V6BuilderEngine
          resolvePageMap={(doc) => GetDocumentLayoutDiagnostics('', '', JSON.stringify(doc))}
          saveIndicator={<SaveIndicator state={saveState} lastSaved={lastSaved} />}
          preview={preview}
          document={document as V6Document}
          exportName={name || 'template'}
          onChange={(newDoc) => {
            setDocument(newDoc)
            setDirty(true)
          }}
        />
      </div>
    </div>
  )
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(
      () => reject(new Error('The desktop service did not respond. Please retry.')),
      timeoutMs,
    )
    promise.then(
      (value) => {
        window.clearTimeout(timeout)
        resolve(value)
      },
      (error) => {
        window.clearTimeout(timeout)
        reject(error)
      },
    )
  })
}

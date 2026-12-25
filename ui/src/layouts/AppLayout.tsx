import { useState, useEffect } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Toaster } from '@/components/ui/toaster'
import { IsFirstRun } from '../../bindings/quotierlabs/internal/transport/wails/companyhandler'
import {
  ConsumeUpdateNotice,
  GetPreferences,
  RecordUpdateCheck,
} from '../../bindings/quotierlabs/internal/transport/wails/apphandler'
import { CheckForUpdates } from '../../bindings/quotierlabs/internal/transport/wails/updatehandler'
import {
  DiscoverLegacyData,
  ImportLegacyData,
  SkipLegacyData,
} from '../../bindings/quotierlabs/internal/transport/wails/legacyhandler'
import type * as legacydata from '../../bindings/quotierlabs/internal/infrastructure/legacydata/models'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { AlertCircle, Database, Loader2, ShieldCheck } from 'lucide-react'
import { errorMessage, isCancelledError } from '@/lib/utils'
import { useToast } from '@/hooks/use-toast'

export function AppLayout() {
  const { toast } = useToast()
  const [isNarrow, setIsNarrow] = useState(false)
  const [loading, setLoading] = useState(true)
  const [initError, setInitError] = useState('')
  const [bootstrapAttempt, setBootstrapAttempt] = useState(0)
  const [legacyCandidates, setLegacyCandidates] = useState<legacydata.Candidate[]>([])
  const [legacyChoice, setLegacyChoice] = useState('')
  const [legacyAction, setLegacyAction] = useState<'import' | 'skip' | ''>('')
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    const handleResize = () => {
      setIsNarrow(window.innerWidth < 1100)
    }

    handleResize()
    window.addEventListener('resize', handleResize)

    let cancelled = false
    const bootstrap = async () => {
      setLoading(true)
      setInitError('')
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const candidates = await withTimeout(DiscoverLegacyData(), 5000)
          if (cancelled) return
          if (candidates?.length) {
            setLegacyCandidates(candidates)
            setLegacyChoice(candidates[0].path)
            setLoading(false)
            return
          }
          const isFirst = await withTimeout(IsFirstRun(), 3000)
          if (cancelled) return
          if (isFirst) navigate('/onboarding')
          else {
            setLoading(false)
            void ConsumeUpdateNotice().then((version) => {
              if (version)
                toast({
                  title: `Updated to Quotier Labs ${version}`,
                  description: 'Your data and settings are ready.',
                })
            })
          }
          return
        } catch (err) {
          if (attempt === 3 && !cancelled) {
            setInitError(
              `Could not initialize the application. Your local data was not changed. ${String(err)}`,
            )
            setLoading(false)
          }
          await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)))
        }
      }
    }
    bootstrap()

    return () => {
      cancelled = true
      window.removeEventListener('resize', handleResize)
    }
  }, [bootstrapAttempt, navigate, toast])

  const importLegacy = async () => {
    if (!legacyChoice) return
    setLegacyAction('import')
    try {
      await ImportLegacyData(legacyChoice)
    } catch (error) {
      if (!isCancelledError(error)) {
        toast({
          title: 'Could not import existing data',
          description: `Nothing was removed. ${errorMessage(error)}`,
          variant: 'destructive',
        })
      }
      setLegacyAction('')
    }
  }

  const skipLegacy = async () => {
    setLegacyAction('skip')
    try {
      await SkipLegacyData()
      setLegacyCandidates([])
      setBootstrapAttempt((value) => value + 1)
    } catch (error) {
      if (!isCancelledError(error)) {
        toast({
          title: 'Could not save your choice',
          description: errorMessage(error),
          variant: 'destructive',
        })
      }
      setLegacyAction('')
    }
  }

  if (loading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-background text-sm text-muted-foreground">
        <div className="ql-icon-tile ql-icon-tile-md">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        </div>
        <span>Preparing your workspace…</span>
      </div>
    )
  }
  if (legacyCandidates.length > 0)
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-4 sm:p-8">
        <Toaster />
        <Card className="ql-restore-dialog w-full max-w-xl">
          <CardHeader className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="ql-icon-tile ql-icon-tile-onb">
                <Database className="size-5" aria-hidden="true" />
              </div>
              <p className="ql-eyebrow">Data migration</p>
            </div>
            <CardTitle className="text-[20px] font-semibold leading-[27px] text-foreground">
              Existing Quotier Labs data found
            </CardTitle>
            <CardDescription className="text-[14px] leading-6">
              This version stores development data in a safer project-local folder. Choose the data
              you want to carry forward. The original file will not be changed or deleted.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <fieldset className="space-y-2" disabled={legacyAction !== ''}>
              <legend className="sr-only">Data to import</legend>
              {legacyCandidates.map((candidate) => (
                <label
                  key={candidate.path}
                  className={`block cursor-pointer rounded-[10px] border p-3.5 transition-colors ${
                    legacyChoice === candidate.path
                      ? 'ql-surface-tinted border-primary ring-1 ring-primary'
                      : 'border-[var(--divider)] bg-[var(--field)] hover:bg-accent/40'
                  }`}
                >
                  <span className="flex items-start gap-3">
                    <input
                      className="mt-1 accent-primary"
                      type="radio"
                      name="legacy-data"
                      value={candidate.path}
                      checked={legacyChoice === candidate.path}
                      onChange={() => setLegacyChoice(candidate.path)}
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-foreground">
                        {candidate.display_path}
                      </span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {candidate.company_count}{' '}
                        {candidate.company_count === 1 ? 'company' : 'companies'} ·{' '}
                        {candidate.quotation_count} quotations · {formatBytes(candidate.size)} ·
                        modified {formatDate(candidate.modified_at)}
                      </span>
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="flex items-start gap-2.5 rounded-[8px] border border-[var(--divider)] bg-[var(--table-header)] p-3 text-xs leading-5 text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              Import uses a verified database snapshot. Quotier Labs will close afterward; reopen it
              to finish any required schema migration.
            </div>
          </CardContent>
          <CardFooter className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={skipLegacy} disabled={legacyAction !== ''}>
              {legacyAction === 'skip' && <Loader2 className="animate-spin" aria-hidden="true" />}
              Start with fresh data
            </Button>
            <Button onClick={importLegacy} disabled={!legacyChoice || legacyAction !== ''}>
              {legacyAction === 'import' && <Loader2 className="animate-spin" aria-hidden="true" />}
              Import and restart
            </Button>
          </CardFooter>
        </Card>
      </main>
    )
  if (initError)
    return (
      <main className="flex h-screen items-center justify-center bg-background p-6">
        <Card className="ql-dialog-surface w-full max-w-md p-6">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="ql-danger-card inline-flex size-9 shrink-0 items-center justify-center">
                <AlertCircle className="size-5" aria-hidden="true" />
              </div>
              <p className="ql-eyebrow">Startup error</p>
            </div>
            <h1 className="text-[20px] font-semibold leading-[27px] text-foreground">
              Quotier Labs could not start
            </h1>
            <p role="alert" className="ql-danger-card p-3 text-sm leading-5">
              {initError}
            </p>
            <div className="flex flex-wrap gap-2.5">
              <Button onClick={() => setBootstrapAttempt((value) => value + 1)}>Retry</Button>
              <Button
                variant="outline"
                onClick={() => {
                  setInitError('')
                  setLoading(false)
                  navigate('/')
                }}
              >
                Open workspace
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              If this persists, review the desktop logs.
            </p>
          </div>
        </Card>
      </main>
    )

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
      <Toaster />
      <AutomaticUpdateCheck />
      <Sidebar collapsed={isNarrow} />

      <main className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <div className="ql-page flex-1 overflow-auto" key={location.pathname}>
          <Outlet />
        </div>
      </main>
    </div>
  )
}

function AutomaticUpdateCheck() {
  const { toast } = useToast()
  useEffect(() => {
    let cancelled = false
    let timer = 0
    void GetPreferences()
      .then((preferences) => {
        const last = Date.parse(preferences.last_update_check_utc || '')
        const due = !Number.isFinite(last) || Date.now() - last >= 24 * 60 * 60 * 1000
        if (!preferences.automatic_updates || !due || cancelled) return
        // Small jitter keeps multiple machines from checking GitHub simultaneously.
        timer = window.setTimeout(
          () => {
            void CheckForUpdates()
              .then(async (result) => {
                await RecordUpdateCheck()
                if (
                  !cancelled &&
                  (result.status === 'available' || result.status === 'manual-available') &&
                  result.candidate
                ) {
                  toast({
                    title: `Quotier Labs ${result.candidate.version} is available`,
                    description:
                      result.status === 'manual-available'
                        ? 'Open Settings to view the GitHub release and manual install instructions.'
                        : 'Open Settings when you are ready to review and install it.',
                  })
                }
              })
              .catch(() => undefined)
          },
          1500 + Math.round(Math.random() * 3000),
        )
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [toast])
  return null
}

function formatBytes(value: number) {
  if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`
  return `${(value / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(value: string) {
  const parsed = new Date(value)
  return Number.isNaN(parsed.valueOf()) ? 'unknown date' : parsed.toLocaleString()
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(
      () => reject(new Error('The desktop service did not respond in time.')),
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

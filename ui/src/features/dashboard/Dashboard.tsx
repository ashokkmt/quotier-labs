import { useEffect, useState } from 'react'
import { Building2, Loader2 } from 'lucide-react'
import { GetActiveCompany } from '../../../bindings/quotierlabs/internal/transport/wails/companyhandler'
import type * as company from '../../../bindings/quotierlabs/internal/application/company/models'

export function Dashboard() {
  const [activeCompany, setActiveCompany] = useState<company.CompanyDTO | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    GetActiveCompany()
      .then(setActiveCompany)
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="">
      <div>
        <h1 className="text-2xl font-heading font-bold sm:text-3xl">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Your quotation workspace at a glance.</p>
      </div>
      <section className="rounded-xl border bg-card p-7">
        {loading ? (
          <div className="flex items-center gap-3 text-muted-foreground" role="status">
            <Loader2 className="h-5 w-5 animate-spin" /> Loading company…
          </div>
        ) : error ? (
          <p role="alert" className="text-sm text-destructive">
            Company details could not be loaded. Open Company settings to verify your profile.
          </p>
        ) : (
          <div className="flex items-start gap-[18px]">
            <div className="grid size-12 shrink-0 place-items-center rounded-lg bg-primary/10 dark:bg-transparent text-primary">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-primary mb-0.5">Welcome back</p>
              <h2 className="break-words text-xl font-semibold">
                {activeCompany?.name || 'Your company'}
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                Create and manage professional quotations from the navigation on the left.
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

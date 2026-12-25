import { ShieldCheck } from 'lucide-react'

export function StepBackup() {
  return (
    <section className="ql-surface-tinted flex items-start gap-3.5 p-4 sm:p-5">
      <div className="ql-icon-tile ql-icon-tile-onb" aria-hidden="true">
        <ShieldCheck size={18} strokeWidth={1.8} />
      </div>
      <div className="min-w-0">
        <h3 className="text-[14px] font-semibold leading-5 text-foreground">
          Save a backup after setup
        </h3>
        <p className="mt-1 text-[13px] leading-[19px] text-[var(--muted-onboarding)]">
          Download a backup from Settings -&gt; Backups once you&apos;ve finished. Keep a copy in a
          different location so you can restore it if needed.
        </p>
      </div>
    </section>
  )
}

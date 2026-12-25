import { Building2 } from 'lucide-react'

export function StepWelcome() {
  return (
    <section className="ql-surface-tinted flex items-start gap-3.5 p-4 sm:p-5">
      <div className="ql-icon-tile ql-icon-tile-onb" aria-hidden="true">
        <Building2 size={18} strokeWidth={1.8} />
      </div>
      <div className="min-w-0">
        <h3 className="text-[14px] font-semibold leading-5 text-foreground">
          Start with your company
        </h3>
        <p className="mt-1 text-[13px] leading-[19px] text-[var(--muted-onboarding)]">
          You only need your company name and state to create your first quotation. You can add your
          logo, tax details, and payment instructions as you go.
        </p>
      </div>
    </section>
  )
}

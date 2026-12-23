import { Building2 } from 'lucide-react'
export function StepWelcome() {
  return (
    <section className="flex gap-4 items-start rounded-xl border bg-background p-5">
      <Building2 className="size-11 shrink-0 rounded-lg bg-accent p-2.5 text-primary" />
      <div>
        <h3 className="mb-2 text-base font-semibold">Start with your company</h3>
        <p className="text-muted-foreground leading-relaxed">
          You only need your company name and state to create your first quotation. You can add your
          logo, tax details and payment instructions as you go.
        </p>
      </div>
    </section>
  )
}

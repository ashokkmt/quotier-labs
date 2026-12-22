import { FileText, LayoutTemplate } from 'lucide-react'
export function StepDocumentSettings() {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {(
        [
          [FileText, 'Blank document', 'Start from scratch on an A4 page.'],
          [LayoutTemplate, 'Template', 'Reuse a layout and customize it for your customer.'],
        ] as const
      ).map(([Icon, title, description]) => (
        <section key={title} className="rounded-xl border bg-background p-5">
          <Icon className="text-primary mb-3" />
          <h3 className="mb-1 font-semibold">{title}</h3>
          <p className="text-muted-foreground">{description}</p>
        </section>
      ))}
    </div>
  )
}

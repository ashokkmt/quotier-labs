import { PageHeader } from '@/components/PageHeader'

export function Products() {
  return (
    <div className="ql-workspace-stack">
      <PageHeader
        eyebrow="CATALOG"
        title="Products"
        subtitle="A central place for the products you quote."
      />
      <section className="rounded-[12px] border bg-card p-7">
        <span className="inline-block rounded-full bg-[var(--icon-tile)] px-3 py-1 text-xs font-semibold text-[var(--icon-tile-fg)]">
          Coming soon
        </span>
        <h2 className="mt-3 mb-1.5 text-[20px] font-semibold leading-7 tracking-[-0.015em] text-foreground">
          Product catalog
        </h2>
        <p className="max-w-[54ch] text-sm text-muted-foreground">
          You&apos;ll be able to save products and add them to quotes without re-entering the
          details.
        </p>
      </section>
    </div>
  )
}

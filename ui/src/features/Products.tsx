export function Products() {
  return (
    <div>
      <header>
        <h1>Products</h1>
        <p>A central place for the products you quote.</p>
      </header>
      <section className="rounded-xl border bg-card p-7">
        <span className="inline-block rounded-full px-2.5 py-1 bg-accent text-primary">
          Coming soon
        </span>
        <h2 className="mt-3 mb-1 text-xl font-semibold">Product catalog</h2>
        <p className="text-muted-foreground">
          You'll be able to save products and add them to quotes without re-entering the details.
        </p>
      </section>
    </div>
  )
}

// Parse decimal strings before converting to paise or GST basis points.
export function minorUnits(input: string): number | null {
  const value = input.trim()
  if (!/^\d+(?:\.\d{0,2})?$/.test(value)) return null
  const [whole, fraction = ''] = value.split('.')
  const amount = Number(whole + fraction.padEnd(2, '0'))
  return Number.isSafeInteger(amount) ? amount : null
}

export function price(amount: string, rate: string | null) {
  const base = minorUnits(amount)
  if (base === null) return null
  if (rate === null) return { GrandTotal: base, NetAmount: null, GSTRateBps: null, GSTAmount: null }
  const bps = minorUnits(rate)
  if (bps === null || bps > 10000) return null
  const tax = Number((BigInt(base) * BigInt(bps) + 5000n) / 10000n)
  if (!Number.isSafeInteger(base + tax)) return null
  return { GrandTotal: base + tax, NetAmount: base, GSTRateBps: bps, GSTAmount: tax }
}

export function decimal(amount: number) {
  return Math.trunc(amount / 100) + '.' + String(amount % 100).padStart(2, '0')
}

const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
})
export function money(amount: number | bigint) {
  const paise = BigInt(amount)
  return rupees.format(paise / 100n) + '.' + String(paise % 100n).padStart(2, '0')
}
export function calendarDate(date: string) {
  return new Date(date + 'T00:00:00').toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

import { PageContext, gapBefore, pageGap } from './pagination'
import { useContext, useState, Fragment } from 'react'
import { NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Plus, Trash2 } from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import { AppSelect } from '@/components/ui/select'
import { BoundedNumberInput } from './BoundedNumberInput'
import { V6_LINE_ITEM_COLUMNS, nodeID } from './model'
import { calculateAdvisoryTotals, type AdvisoryLineItem } from './lineItemCalculation'

type Row = AdvisoryLineItem
type Column = { key: (typeof V6_LINE_ITEM_COLUMNS)[number]; label?: string; width?: number }
const defaultColumns: Column[] = [
  { key: 'description', label: 'Description' },
  { key: 'quantity', label: 'Qty' },
  { key: 'rate', label: 'Rate ₹' },
  { key: 'tax_rate', label: 'Tax %' },
  { key: 'amount', label: 'Amount ₹' },
]

export function LineItemNodeView({ node, updateAttributes, selected }: ReactNodeViewProps) {
  const rows = (node.attrs.rows ?? []) as Row[]
  const columns = (node.attrs.columns?.length ? node.attrs.columns : defaultColumns) as Column[]
  const map = useContext(PageContext)
  type Piece = { offset: number; height?: number; gap?: { height: number; destination: number } }
  const pieces: Record<number, Piece[]> = {}
  const heights: Record<number, number> = {}
  const descColumn = columns.findIndex((c) => c.key === 'description')
  map?.ranges.forEach((r, i) => {
    if (r.tableId !== node.attrs.id || r.repeated) return
    heights[r.row] = (heights[r.row] || 0) + r.height / 75
    if (!r.row) return
    let start = i
    while (
      start > 0 &&
      map.ranges[start - 1].repeated &&
      map.ranges[start - 1].tableId === r.tableId
    )
      start--
    const height = gapBefore(map, start)
    const piece: Piece = { offset: r.cellOffsets?.[descColumn] ?? 0, height: r.height / 75 }
    if (height > 0)
      piece.gap = { height, destination: (r.page - 1) * (map.pageHeight / 75 + pageGap) }
    ;(pieces[r.row] ??= []).push(piece)
  })
  const weight = (key: string) => (key === 'description' ? 4 : 1.25)
  const sum = columns.reduce((n, c) => n + weight(c.key), 0)
  const widths = columns.map(
    (c) => c.width || (Number(node.attrs.width || 45128) * weight(c.key)) / sum,
  )
  const totalWidth = widths.reduce((a, b) => a + b, 0)
  const totals = calculateAdvisoryTotals(rows)
  const update = (index: number, patch: Partial<Row>) =>
    updateAttributes({ rows: rows.map((row, i) => (i === index ? { ...row, ...patch } : row)) })
  return (
    <NodeViewWrapper
      data-v6-line-items=""
      data-v6-node-id={node.attrs.id}
      contentEditable={false}
      className={`group relative max-w-full rounded border bg-card text-card-foreground ${selected ? 'ring-2 ring-primary' : ''}`}
      style={{
        width: node.attrs.width ? `${Number(node.attrs.width) / 75}px` : '100%',
        marginLeft:
          node.attrs.alignment === 'center' || node.attrs.alignment === 'right'
            ? 'auto'
            : undefined,
        marginRight: node.attrs.alignment === 'center' ? 'auto' : undefined,
      }}
    >
      <table className="w-full table-fixed text-[8pt] leading-tight">
        <colgroup>
          {columns.map((c, i) => (
            <col key={c.key} style={{ width: (widths[i] * 100) / totalWidth + '%' }} />
          ))}
        </colgroup>
        <thead
          className="text-gray-950"
          style={{ backgroundColor: node.attrs.header_background || '#E5E7EB' }}
        >
          <tr style={{ height: heights[0] }}>
            {columns.map((column) => (
              <th key={column.key} className="p-2 text-left">
                {column.label || labelFor(column.key)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) =>
            (pieces[index + 1] ?? [{ offset: 0 }]).map(({ offset, height, gap }, part, parts) => {
              const end = parts[part + 1]?.offset ?? row.description.length
              const text =
                offset < 0 ? '' : row.description.slice(offset, end < 0 ? undefined : end)
              const updatePiece = (i: number, patch: Partial<Row>) => {
                if (patch.description === undefined) return update(i, patch)
                update(i, {
                  description:
                    row.description.slice(0, offset) +
                    patch.description +
                    row.description.slice(offset + text.length),
                })
              }
              return (
                <Fragment key={row.id + '-' + part}>
                  {gap && (
                    <>
                      <tr aria-hidden>
                        <td
                          data-page-target={gap.destination}
                          colSpan={columns.length}
                          style={{ height: gap.height, border: 0, padding: 0 }}
                        />
                      </tr>
                      <tr
                        aria-hidden
                        style={{ height: heights[0] }}
                        className="bg-muted select-none"
                      >
                        {columns.map((c) => (
                          <th key={c.key}>{c.label || labelFor(c.key)}</th>
                        ))}
                      </tr>
                    </>
                  )}
                  <tr className="border-t" style={{ height }}>
                    {columns.map((column, col) => (
                      <td key={column.key} className="p-1">
                        {(part === 0 || (column.key === 'description' && offset >= 0)) &&
                          lineItemCell(
                            { ...row, description: text },
                            index,
                            column.key,
                            updatePiece,
                            totals.lines[index],
                            500 - row.description.length + text.length,
                            part,
                          )}
                        {part === 0 && col === columns.length - 1 && (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="absolute -right-7 top-0 h-6 w-6 text-muted-foreground"
                            aria-label={`Remove item ${index + 1}`}
                            onClick={() =>
                              updateAttributes({ rows: rows.filter((_, i) => i !== index) })
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </td>
                    ))}
                  </tr>
                </Fragment>
              )
            }),
          )}
        </tbody>
      </table>
      <div
        className="flex flex-wrap justify-end gap-4 border-t bg-muted/30 px-3 py-2 text-xs"
        style={{
          minHeight: Object.entries(heights).reduce(
            (sum, [key, h]) => sum + (Number(key) > rows.length ? h : 0),
            0,
          ),
        }}
        aria-label="Advisory totals"
      >
        {node.attrs.show_subtotal && <span>Subtotal: {money(totals.subtotal)}</span>}
        {node.attrs.show_discount && <span>Discount: {money(totals.discount)}</span>}
        {node.attrs.show_tax && <span>Tax: {money(totals.tax)}</span>}
        <strong>Grand total: {money(totals.grand)}</strong>
        <span className="text-muted-foreground">Advisory until saved</span>
      </div>
      <div
        className={`absolute right-0 bottom-full z-20 group-hover:flex group-focus-within:flex ${selected ? 'flex' : 'hidden'} max-w-full items-start rounded-md border bg-popover text-popover-foreground shadow-md`}
      >
        <details className="max-h-64 overflow-auto px-3 py-2 text-xs">
          <summary className="cursor-pointer font-medium">Line-item table settings</summary>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className="grid gap-1">
              Table alignment
              <AppSelect
                label="Line-item table alignment"
                value={node.attrs.alignment || 'left'}
                options={['left', 'center', 'right'].map((value) => ({
                  value,
                  label: value[0].toUpperCase() + value.slice(1),
                }))}
                onValueChange={(alignment) => updateAttributes({ alignment })}
              />
            </label>
            <label className="grid gap-1">
              Table width (mm)
              <BoundedNumberInput
                label="Line-item table width in millimetres"
                min={40}
                max={190}
                value={Math.round(Number(node.attrs.width || 45128) / 283.465)}
                onCommit={(value) => updateAttributes({ width: Math.round(value * 283.465) })}
              />
            </label>
            <label className="grid gap-1 sm:col-span-2">
              Header background
              <AppSelect
                label="Line-item header background"
                value={node.attrs.header_background || '#E5E7EB'}
                options={[
                  { value: '#E5E7EB', label: 'Light gray' },
                  { value: '#DBEAFE', label: 'Light blue' },
                  { value: '#FEF3C7', label: 'Light yellow' },
                  { value: '#FFFFFF', label: 'White' },
                ]}
                onValueChange={(header_background) => updateAttributes({ header_background })}
              />
            </label>
            {V6_LINE_ITEM_COLUMNS.map((key) => {
              const column = columns.find((item) => item.key === key)
              return (
                <div key={key} className="flex items-center gap-2">
                  <Checkbox
                    aria-label={`Show ${labelFor(key)} column`}
                    checked={Boolean(column)}
                    disabled={Boolean(column) && columns.length === 1}
                    onCheckedChange={(checked) =>
                      updateAttributes({
                        columns: checked
                          ? [...columns, { key, label: labelFor(key) }]
                          : columns.filter((item) => item.key !== key),
                      })
                    }
                  />
                  <Input
                    aria-label={`${labelFor(key)} column label`}
                    className="h-8"
                    disabled={!column}
                    value={column?.label || labelFor(key)}
                    maxLength={80}
                    onChange={(event) =>
                      updateAttributes({
                        columns: columns.map((item) =>
                          item.key === key ? { ...item, label: event.target.value } : item,
                        ),
                      })
                    }
                  />
                </div>
              )
            })}
            {(['show_subtotal', 'show_discount', 'show_tax', 'show_grand_total'] as const).map(
              (key) => (
                <label key={key} className="flex items-center gap-2">
                  <Checkbox
                    checked={Boolean(node.attrs[key])}
                    onCheckedChange={(checked) => updateAttributes({ [key]: checked === true })}
                  />
                  {key.replace('show_', '').replace('_', ' ')}
                </label>
              ),
            )}
          </div>
        </details>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="m-2"
          onClick={() => updateAttributes({ rows: [...rows, blankRow()] })}
        >
          <Plus className="mr-2 h-4 w-4" /> Add item
        </Button>
      </div>
    </NodeViewWrapper>
  )
}

function lineItemCell(
  row: Row,
  index: number,
  key: Column['key'],
  update: (index: number, patch: Partial<Row>) => void,
  result: { taxable: number; tax: number; amount: number },
  maxLength: number,
  part: number,
) {
  if (key === 'description')
    return (
      <textarea
        rows={1}
        className="block resize-none bg-transparent focus:ring-1 focus:ring-ring [field-sizing:content]"
        aria-label={`Item ${index + 1} description${part ? ' continued ' + part : ''}`}
        value={row.description}
        maxLength={maxLength}
        onChange={(event) => update(index, { description: event.target.value })}
      />
    )
  if (key === 'quantity')
    return (
      <NumberCell
        label={`Item ${index + 1} quantity`}
        value={row.quantity}
        onChange={(quantity) => update(index, { quantity })}
      />
    )
  if (key === 'rate')
    return (
      <NumberCell
        money
        label={`Item ${index + 1} rate`}
        value={row.rate}
        onChange={(rate) => update(index, { rate })}
      />
    )
  if (key === 'discount')
    return (
      <NumberCell
        money
        label={`Item ${index + 1} discount`}
        value={row.discount}
        onChange={(discount) => update(index, { discount })}
      />
    )
  if (key === 'tax_rate')
    return (
      <div className="flex items-center gap-1">
        <NumberCell
          label={`Item ${index + 1} tax rate`}
          value={row.tax_rate}
          onChange={(tax_rate) => update(index, { tax_rate })}
        />
        <label className="flex items-center gap-1" title="Tax inclusive">
          <Checkbox
            checked={row.tax_inclusive}
            onCheckedChange={(checked) => update(index, { tax_inclusive: checked === true })}
          />
          <span className="sr-only">Inclusive</span>
        </label>
      </div>
    )
  return (
    <span className="block text-right">
      {money(key === 'taxable' ? result.taxable : key === 'tax' ? result.tax : result.amount)}
    </span>
  )
}

const labelFor = (key: Column['key']) =>
  ({
    description: 'Description',
    quantity: 'Qty',
    rate: 'Rate ₹',
    discount: 'Discount ₹',
    tax_rate: 'Tax %',
    taxable: 'Taxable ₹',
    tax: 'Tax ₹',
    amount: 'Amount ₹',
  })[key]
const money = (minor: number) => `₹${(minor / 100).toFixed(2)}`

const blankRow = (): Row => ({
  id: nodeID(),
  description: '',
  quantity: 1,
  rate: 0,
  discount: 0,
  tax_rate: 18,
  tax_inclusive: false,
})
function NumberCell({
  money = false,
  label,
  value,
  onChange,
}: {
  money?: boolean
  label: string
  value: number
  onChange: (value: number) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <Input
      aria-label={label}
      inputMode="decimal"
      value={draft ?? (money ? (value / 100).toFixed(2) : String(value))}
      onChange={(e) => {
        const raw = e.target.value
        if (!/^\d*\.?\d*$/.test(raw)) return
        setDraft(raw)
        const n = Number(raw)
        if (Number.isFinite(n)) onChange(money ? Math.round(n * 100) : n)
      }}
      onBlur={() => setDraft(null)}
    />
  )
}

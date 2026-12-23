import type { V6Style } from './model'
import { createContext } from 'react'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import type { Node } from '@tiptap/pm/model'

export type PageRange = {
  nodeId: string
  page: number
  y: number
  height: number
  offset: number
  tableId?: string
  row: number
  repeated?: boolean
  cellOffsets?: number[]
}
export type PageMap = {
  bodyTop: number
  bodyBottom: number
  pageWidth: number
  pageHeight: number
  pageCount: number
  ranges: PageRange[]
  diagnostics: Array<{ code: string; nodeId: string; message: string }>
}
export const PageContext = createContext<PageMap | null>(null)
export const pageGap = 12
export const paginationKey = new PluginKey<DecorationSet>('v6Pagination')
export function gapBefore(map: PageMap, index: number) {
  const prev = map.ranges[index - 1],
    current = map.ranges[index]
  if (!prev || current.page === prev.page) return 0
  return (map.pageHeight - prev.y - prev.height + current.y) / 75 + pageGap
}
// Cell offsets are UTF-16 text counts, including one newline per paragraph boundary.
// Resolve them against the current tree so ProseMirror wrapper tokens stay out of Go.
function cellAnchor(cell: Node, offset: number) {
  let anchor: number | undefined
  cell.descendants((child, pos) => {
    if (anchor !== undefined || !child.isTextblock) return
    if (offset <= child.content.size) anchor = pos + 1 + offset
    else offset -= child.content.size + 1
  })
  return anchor
}

export function alignPageGaps(root: HTMLElement, zoom: number) {
  const origin = root.getBoundingClientRect().top
  const seenHeaders = new Set<string>()
  for (const spacer of root.querySelectorAll<HTMLElement>('[data-cell-target]')) {
    const table = spacer.closest('table')
    const cell = spacer.closest('td,th')
    if (!table || !cell) continue
    const rect = spacer.getBoundingClientRect()
    const target = Number(spacer.dataset.cellTarget)
    spacer.style.height = Math.max(0, target - (rect.top - origin) / zoom) + 'px'
    spacer.replaceChildren()
    const count = Number(spacer.dataset.repeatCount)
    if (!count || seenHeaders.has(String(target))) continue
    seenHeaders.add(String(target))
    const copy = table.cloneNode(false) as HTMLTableElement
    copy.inert = true
    copy.removeAttribute('data-v6-node-id')
    const cols = table.querySelector('colgroup')
    if (cols) copy.append(cols.cloneNode(true))
    const body = copy.createTBody()
    for (const row of Array.from(table.rows)
      .filter((r) => !r.classList.contains('ProseMirror-widget'))
      .slice(0, count))
      body.append(row.cloneNode(true))
    copy.querySelectorAll('[id],[data-v6-node-id]').forEach((el) => {
      el.removeAttribute('id')
      el.removeAttribute('data-v6-node-id')
    })
    const bounds = table.getBoundingClientRect()
    spacer.style.position = 'relative'
    Object.assign(copy.style, {
      position: 'absolute',
      margin: '0',
      left: (bounds.left - rect.left) / zoom + 'px',
      top: Number(spacer.dataset.headerTarget) - (rect.top - origin) / zoom + 'px',
      width: bounds.width / zoom + 'px',
      maxWidth: 'none',
      background: 'white',
      zIndex: '2',
    })
    spacer.append(copy)
  }
  // Read first, then write. Account for earlier corrections without forcing repeated layouts.
  const gaps = Array.from(root.querySelectorAll<HTMLElement>('[data-page-target]')).map(
    (element) => {
      const rect = element.getBoundingClientRect()
      return { element, top: (rect.top - origin) / zoom, height: rect.height / zoom }
    },
  )
  let shift = 0
  for (const { element, top, height } of gaps) {
    const required = Math.max(0, Number(element.dataset.pageTarget) - top - shift)
    if (Math.abs(height - required) > 0.05) element.style.height = required + 'px'
    shift += required - height
  }
}

function decorations(doc: Node, map: PageMap, styles: V6Style[]) {
  const widgets: Decoration[] = []
  const positions = new Map<string, { node: Node; pos: number }>()
  doc.descendants((node, pos) => {
    if (node.type.name === 'paragraph') {
      const a = node.attrs
      const style = styles.find((s) => s.name === a.style)
      if (style) {
        const css = [
          'font-size:' + Number(style.font_size) / 100 + 'pt',
          'line-height:' + Number(a.line_height || style.line_height),
          'margin-top:' + Number(a.spacing_before || style.spacing_before || 0) / 100 + 'pt',
          'margin-bottom:' + Number(a.spacing_after || style.spacing_after || 0) / 100 + 'pt',
          'margin-left:' + Number(a.left_indent || style.left_indent || 0) / 100 + 'pt',
          'margin-right:' + Number(a.right_indent || style.right_indent || 0) / 100 + 'pt',
          'font-weight:' + (style.bold ? 'bold' : 'normal'),
          'font-style:' + (style.italic ? 'italic' : 'normal'),
        ]
        if (['Quotier Sans', 'Quotier Serif', 'Quotier Mono'].includes(style.font_family))
          css.push('font-family:' + style.font_family)
        if (/^#[0-9a-f]{6}$/i.test(style.color)) css.push('color:' + style.color)
        const align = a.alignment || style.alignment
        if (['left', 'right', 'center', 'justify'].includes(align)) css.push('text-align:' + align)
        widgets.push(Decoration.node(pos, pos + node.nodeSize, { style: css.join(';') }))
      }
    }
    if (node.attrs.id) positions.set(node.attrs.id, { node, pos })
  })

  const tableRows = new Map<string, number[]>()
  for (const [id, { node, pos }] of positions) {
    if (node.type.name === 'table') {
      const anchors: number[] = []
      node.forEach((_, offset) => anchors.push(pos + 1 + offset))
      tableRows.set(id, anchors)
    }
  }
  map.ranges.forEach((range, i) => {
    const rowPos = range.tableId ? tableRows.get(range.tableId)?.[range.row] : undefined
    if (rowPos !== undefined && !range.repeated && !range.cellOffsets) {
      const row = doc.nodeAt(rowPos)
      if (row)
        widgets.push(
          Decoration.node(rowPos, rowPos + row.nodeSize, {
            style: 'height:' + range.height / 75 + 'px',
          }),
        )
    }
    const height = gapBefore(map, i)
    if (height <= 0) return
    const destination =
      (range.page - 1) * (map.pageHeight / 75 + pageGap) + (range.y - map.bodyTop) / 75
    const target = positions.get(range.tableId || range.nodeId)
    if (!target) return
    const { node, pos } = target
    if (range.tableId) {
      const rows = map.ranges
        .slice(i)
        .filter((r) => r.page === range.page && r.tableId === range.tableId)
      const row = rows.find((r) => !r.repeated)?.row
      if (row === undefined) return
      if (node.type.name === 'lineItemTable' && row > 0) return
      if (node.type.name === 'table' && (row > 0 || range.cellOffsets) && row < node.childCount) {
        let anchor = pos + 1
        for (let j = 0; j < row; j++) anchor += node.child(j).nodeSize
        const fragment = rows.find((r) => !r.repeated)
        if (fragment?.cellOffsets) {
          const continuation =
            height + rows.filter((r) => r.repeated).reduce((n, r) => n + r.height / 75, 0)
          node.child(row).forEach((cell, cellPos, index) => {
            const start = fragment.cellOffsets?.[index] ?? -1
            if (start < 0) return
            const local = cellAnchor(cell, start)
            if (local === undefined) return
            widgets.push(
              Decoration.widget(
                anchor + 2 + cellPos + local,
                () => {
                  const span = document.createElement('span')
                  span.contentEditable = 'false'
                  span.dataset.cellTarget = String(
                    destination +
                      (fragment.y - range.y) / 75 +
                      (Number(cell.attrs.padding) || 425) / 75,
                  )
                  span.dataset.repeatCount = String(rows.filter((r) => r.repeated).length)
                  span.dataset.headerTarget = String(destination)
                  span.style.cssText =
                    'display:block;pointer-events:none;height:' + continuation + 'px'
                  return span
                },
                { side: -1, ignoreSelection: true },
              ),
            )
          })
          return
        }
        widgets.push(
          Decoration.widget(
            anchor,
            () => {
              const tr = document.createElement('tr')
              const td = tr.insertCell()
              td.dataset.pageTarget = String(destination)
              td.colSpan = node.attrs.column_widths.length
              td.style.cssText = 'border:none;padding:0;height:' + height + 'px'
              tr.contentEditable = 'false'
              tr.setAttribute('aria-hidden', 'true')
              return tr
            },
            { side: -1 },
          ),
        )
        for (const header of rows.filter((r) => r.repeated)) {
          widgets.push(
            Decoration.widget(
              anchor,
              (view) => {
                const tr = (view
                  .nodeDOM(
                    pos +
                      1 +
                      Array.from({ length: header.row }, (_, j) => node.child(j).nodeSize).reduce(
                        (a, b) => a + b,
                        0,
                      ),
                  )
                  ?.cloneNode(true) ?? document.createElement('tr')) as HTMLElement
                tr.contentEditable = 'false'
                tr.inert = true
                return tr
              },
              { side: -1 },
            ),
          )
        }
        return
      }
    }
    const offset = range.offset || 0
    const start = offset && node.isTextblock ? pos + 1 + Math.min(offset, node.content.size) : pos
    widgets.push(
      Decoration.widget(
        start,
        () => {
          const spacer = document.createElement('span')
          spacer.dataset.pageTarget = String(destination)
          spacer.contentEditable = 'false'
          spacer.setAttribute('aria-hidden', 'true')
          spacer.style.cssText =
            'display:block;pointer-events:none;user-select:none;height:' + height + 'px'
          return spacer
        },
        { side: -1, ignoreSelection: true },
      ),
    )
  })
  return DecorationSet.create(doc, widgets)
}
export const paginationPlugin = new Plugin<DecorationSet>({
  key: paginationKey,
  state: {
    init: () => DecorationSet.empty,
    apply(tr, prev) {
      const map = tr.getMeta(paginationKey)
      return map
        ? decorations(tr.doc, map, tr.getMeta('v6Styles') ?? [])
        : prev.map(tr.mapping, tr.doc)
    },
  },
  props: { decorations: (state) => paginationKey.getState(state) },
})

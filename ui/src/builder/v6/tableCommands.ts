import type { Editor } from '@tiptap/core'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Fragment } from '@tiptap/pm/model'
import { NodeSelection, TextSelection } from '@tiptap/pm/state'
import { CellSelection, TableMap } from '@tiptap/pm/tables'
import {
  clampV6RowMinHeight,
  clampV6TableTrack,
  V6_EMPTY_ROW_MIN_HEIGHT,
  V6_TABLE_TRACK_MIN,
} from './model'

export type TableTarget = {
  tablePos: number
  cellPos: number
  row: number
  column: number
  rows: number
  columns: number
}

export function tableTargetAt(
  editor: Editor,
  position = editor.state.selection.from,
): TableTarget | null {
  const safePosition = Math.max(0, Math.min(position, editor.state.doc.content.size))
  const resolved = editor.state.doc.resolve(safePosition)
  let cellDepth = -1
  for (let depth = resolved.depth; depth > 0; depth--) {
    if (['tableCell', 'tableHeader'].includes(resolved.node(depth).type.name)) {
      cellDepth = depth
      break
    }
  }
  if (cellDepth < 2 || resolved.node(cellDepth - 2).type.name !== 'table') return null
  const table = resolved.node(cellDepth - 2)
  const tablePos = resolved.before(cellDepth - 2)
  const cellPos = resolved.before(cellDepth)
  const map = TableMap.get(table)
  const rect = map.findCell(cellPos - tablePos - 1)
  return {
    tablePos,
    cellPos,
    row: rect.top,
    column: rect.left,
    rows: map.height,
    columns: map.width,
  }
}

export function selectTableRow(editor: Editor, target: TableTarget) {
  return selectCells(editor, target, target.row, 0, target.row, target.columns - 1)
}

export function selectTableCell(editor: Editor, target: TableTarget) {
  return selectCells(editor, target, target.row, target.column, target.row, target.column)
}

export function selectTableColumn(editor: Editor, target: TableTarget) {
  return selectCells(editor, target, 0, target.column, target.rows - 1, target.column)
}

export function selectWholeTable(editor: Editor, target: TableTarget) {
  const table = editor.state.doc.nodeAt(target.tablePos)
  if (!table || table.type.name !== 'table') return false
  editor.view.dispatch(
    editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, target.tablePos)),
  )
  return true
}

export function setSelectedCellBorder(
  editor: Editor,
  side: 'top' | 'right' | 'bottom' | 'left',
  value: unknown,
) {
  const target = tableTargetAt(editor)
  const table = target && editor.state.doc.nodeAt(target.tablePos)
  if (!target || !table || table.type.name !== 'table') return false
  const map = TableMap.get(table)
  const selection = editor.state.selection
  const rect =
    selection instanceof CellSelection
      ? map.rectBetween(
          selection.$anchorCell.pos - target.tablePos - 1,
          selection.$headCell.pos - target.tablePos - 1,
        )
      : { top: target.row, bottom: target.row + 1, left: target.column, right: target.column + 1 }
  const neighborAttributes = {
    top: { rowDelta: -1, columnDelta: 0, opposite: 'border_bottom' },
    right: { rowDelta: 0, columnDelta: 1, opposite: 'border_left' },
    bottom: { rowDelta: 1, columnDelta: 0, opposite: 'border_top' },
    left: { rowDelta: 0, columnDelta: -1, opposite: 'border_right' },
  } as const
  const neighbor = neighborAttributes[side]
  const updates = new Map<number, Record<string, unknown>>()
  const includeCell = (row: number, column: number, attr: string, attrValue: unknown) => {
    if (row < 0 || row >= map.height || column < 0 || column >= map.width) return
    const offset = map.map[row * map.width + column]
    const position = target.tablePos + 1 + offset
    const node = editor.state.doc.nodeAt(position)
    if (!node || !['tableCell', 'tableHeader'].includes(node.type.name)) return
    updates.set(position, { ...(updates.get(position) ?? node.attrs), [attr]: attrValue })
  }
  const selected = new Set<number>()
  for (let row = rect.top; row < rect.bottom; row++) {
    for (let column = rect.left; column < rect.right; column++) {
      const offset = map.map[row * map.width + column]
      const position = target.tablePos + 1 + offset
      if (selected.has(position)) continue
      selected.add(position)
      includeCell(row, column, `border_${side}`, value)
      includeCell(row + neighbor.rowDelta, column + neighbor.columnDelta, neighbor.opposite, value)
    }
  }
  if (!updates.size) return false
  let tr = editor.state.tr
  for (const [position, attrs] of [...updates.entries()].sort((a, b) => b[0] - a[0])) {
    tr = tr.setNodeMarkup(position, undefined, attrs)
  }
  editor.view.dispatch(tr.scrollIntoView())
  return true
}

function selectCells(
  editor: Editor,
  target: TableTarget,
  anchorRow: number,
  anchorColumn: number,
  headRow: number,
  headColumn: number,
) {
  const table = editor.state.doc.nodeAt(target.tablePos)
  if (!table || table.type.name !== 'table') return false
  const map = TableMap.get(table)
  if (anchorRow < 0 || anchorColumn < 0 || headRow >= map.height || headColumn >= map.width)
    return false
  const start = target.tablePos + 1
  const selection = CellSelection.create(
    editor.state.doc,
    start + map.positionAt(anchorRow, anchorColumn, table),
    start + map.positionAt(headRow, headColumn, table),
  )
  editor.view.dispatch(editor.state.tr.setSelection(selection).scrollIntoView())
  return true
}

export function moveTableRow(editor: Editor, target: TableTarget, direction: -1 | 1) {
  const destination = target.row + direction
  const table = validRectangularTable(editor, target)
  if (!table || destination < 0 || destination >= table.childCount) return false
  const rows = children(table)
  ;[rows[target.row], rows[destination]] = [rows[destination], rows[target.row]]
  return replaceTable(editor, target, table, rows, destination, target.column)
}

export function moveTableColumn(editor: Editor, target: TableTarget, direction: -1 | 1) {
  const destination = target.column + direction
  const table = validRectangularTable(editor, target)
  if (!table || destination < 0 || destination >= target.columns) return false
  const rows = children(table).map((row) => {
    const cells = children(row)
    ;[cells[target.column], cells[destination]] = [cells[destination], cells[target.column]]
    return row.type.create(row.attrs, Fragment.fromArray(cells), row.marks)
  })
  const widths = physicalColumnWidths(table)
  ;[widths[target.column], widths[destination]] = [widths[destination], widths[target.column]]
  return replaceTable(editor, target, table, rows, target.row, destination, {
    ...table.attrs,
    column_widths: widths,
  })
}

export function setTableRowMinHeight(editor: Editor, target: TableTarget, value: number) {
  const table = validRectangularTable(editor, target)
  if (!table) return false
  let rowPos = target.tablePos + 1
  for (let index = 0; index < target.row; index++) rowPos += table.child(index).nodeSize
  const row = table.child(target.row)
  editor.view.dispatch(
    editor.state.tr
      .setNodeMarkup(rowPos, undefined, {
        ...row.attrs,
        min_height: clampV6RowMinHeight(value),
      })
      .scrollIntoView(),
  )
  return true
}

// Internal dividers transfer size between their two neighbouring tracks. Only an outer divider
// changes the table extent; this is intentionally independent of Tiptap's DOM resizer.
export function resizeTableColumnBoundary(
  editor: Editor,
  target: TableTarget,
  boundary: number,
  delta: number,
) {
  const table = editor.state.doc.nodeAt(target.tablePos)
  if (!table || table.type.name !== 'table' || boundary < 0 || boundary > target.columns)
    return false
  const widths = physicalColumnWidths(table)
  if (boundary === 0) widths[0] = clampV6TableTrack(widths[0] - delta)
  else if (boundary === widths.length)
    widths[widths.length - 1] = clampV6TableTrack(widths[widths.length - 1] + delta)
  else {
    const left = widths[boundary - 1]
    const right = widths[boundary]
    const allowed = Math.max(
      -(left - V6_TABLE_TRACK_MIN),
      Math.min(delta, right - V6_TABLE_TRACK_MIN),
    )
    widths[boundary - 1] = Math.round(left + allowed)
    widths[boundary] = Math.round(right - allowed)
  }
  const available = editor.isInitialized ? editor.view.dom?.clientWidth * 75 : 0
  if (available && (boundary === 0 || boundary === widths.length)) {
    const edge = boundary === 0 ? 0 : widths.length - 1
    const excess = widths.reduce((a, b) => a + b, 0) - available
    if (excess > 0) widths[edge] = clampV6TableTrack(widths[edge] - excess)
  }
  const map = TableMap.get(table)
  const tr = editor.state.tr.setNodeMarkup(target.tablePos, undefined, {
    ...table.attrs,
    column_widths: widths,
    width: widths.reduce((a, b) => a + b, 0),
  })
  for (const offset of new Set(map.map)) {
    const cell = table.nodeAt(offset)
    if (!cell) continue
    const { left, right } = map.findCell(offset)
    tr.setNodeMarkup(target.tablePos + 1 + offset, undefined, {
      ...cell.attrs,
      colwidth: widths.slice(left, right).map((w) => Math.round(w / 75)),
    })
  }
  editor.view.dispatch(tr)
  return true
}

export function resizeTableRowBoundary(
  editor: Editor,
  target: TableTarget,
  boundary: number,
  delta: number,
  minimums: number[] = [],
) {
  const table = editor.state.doc.nodeAt(target.tablePos)
  if (!table || table.type.name !== 'table' || boundary < 0 || boundary > table.childCount)
    return false
  const heights = children(table).map((row, index) =>
    Math.max(Number(row.attrs.min_height || 0), minimums[index] || V6_EMPTY_ROW_MIN_HEIGHT),
  )
  if (boundary === 0) heights[0] = clampV6RowMinHeight(heights[0] - delta)
  else if (boundary === heights.length)
    heights[heights.length - 1] = clampV6RowMinHeight(heights[heights.length - 1] + delta)
  else {
    const upper = heights[boundary - 1]
    const lower = heights[boundary]
    const upperMin = minimums[boundary - 1] || V6_EMPTY_ROW_MIN_HEIGHT
    const lowerMin = minimums[boundary] || V6_EMPTY_ROW_MIN_HEIGHT
    const allowed = Math.max(-(upper - upperMin), Math.min(delta, lower - lowerMin))
    heights[boundary - 1] = Math.round(upper + allowed)
    heights[boundary] = Math.round(lower - allowed)
  }
  const rows = children(table).map((row, index) =>
    row.type.create(
      { ...row.attrs, min_height: clampV6RowMinHeight(heights[index]) },
      row.content,
      row.marks,
    ),
  )
  return replaceTable(
    editor,
    target,
    table,
    rows,
    Math.min(target.row, rows.length - 1),
    target.column,
  )
}

function validRectangularTable(editor: Editor, target: TableTarget) {
  const table = editor.state.doc.nodeAt(target.tablePos)
  if (!table || table.type.name !== 'table' || target.row < 0 || target.column < 0) return null
  const columns = table.firstChild?.childCount ?? 0
  if (!columns || target.row >= table.childCount || target.column >= columns) return null
  for (let row = 0; row < table.childCount; row++) {
    if (table.child(row).type.name !== 'tableRow' || table.child(row).childCount !== columns)
      return null
  }
  return table
}

function replaceTable(
  editor: Editor,
  target: TableTarget,
  table: ProseMirrorNode,
  rows: ProseMirrorNode[],
  selectedRow: number,
  selectedColumn: number,
  attrs = table.attrs,
  widths?: number[],
) {
  const normalizedRows = widths
    ? rows.map((row) =>
        row.type.create(
          row.attrs,
          Fragment.fromArray(
            children(row).map((cell, index) =>
              cell.type.create(
                {
                  ...cell.attrs,
                  colwidth: [
                    Math.max(48, Math.round((widths[index] || widths.at(-1) || 15000) / 75)),
                  ],
                },
                cell.content,
                cell.marks,
              ),
            ),
          ),
          row.marks,
        ),
      )
    : rows
  const next = table.type.create(attrs, Fragment.fromArray(normalizedRows), table.marks)
  const tr = editor.state.tr
    .replaceWith(target.tablePos, target.tablePos + table.nodeSize, next)
    .setMeta('addToHistory', true)
  const map = TableMap.get(next)
  const cellPos = target.tablePos + 1 + map.positionAt(selectedRow, selectedColumn, next)
  tr.setSelection(TextSelection.near(tr.doc.resolve(cellPos + 1))).scrollIntoView()
  editor.view.dispatch(tr)
  return true
}

function physicalColumnWidths(table: ProseMirrorNode) {
  const stored = Array.isArray(table.attrs.column_widths) ? [...table.attrs.column_widths] : []
  const map = TableMap.get(table)
  return Array.from({ length: map.width }, (_, index) => {
    if (stored.length === map.width && stored[index] > 0) return Number(stored[index])
    const colwidth = table.nodeAt(map.map[index])?.attrs.colwidth
    const pixels = Array.isArray(colwidth) ? Number(colwidth[0]) : 0
    return pixels > 0 ? Math.round(pixels * 75) : Number(stored[index] || 15000)
  })
}

function children(node: ProseMirrorNode) {
  const result: ProseMirrorNode[] = []
  node.forEach((child) => result.push(child))
  return result
}

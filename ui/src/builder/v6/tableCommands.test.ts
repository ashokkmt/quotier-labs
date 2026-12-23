import { Editor } from '@tiptap/core'
import { afterEach, describe, expect, it } from 'vitest'
import { v6Extensions } from './extensions'
import {
  moveTableColumn,
  moveTableRow,
  resizeTableColumnBoundary,
  resizeTableRowBoundary,
  selectTableColumn,
  selectTableRow,
  selectTableCell,
  selectWholeTable,
  setSelectedCellBorder,
  setTableRowMinHeight,
  tableTargetAt,
} from './tableCommands'
import { NodeSelection } from '@tiptap/pm/state'

let editor: Editor | null = null

afterEach(() => {
  editor?.destroy()
  editor = null
})

const cell = (id: string, text: string, width: number) => ({
  type: 'tableCell',
  attrs: { colspan: 1, rowspan: 1, colwidth: [width], background: 'transparent' },
  content: [{ type: 'paragraph', attrs: { id }, content: [{ type: 'text', text }] }],
})

// Headless TipTap skips registration of ProseMirror plugins until mount.
function registerPlugins(editor: Editor) {
  editor.view.updateState(editor.state.reconfigure({ plugins: editor.extensionManager.plugins }))
}

function createEditor() {
  editor = new Editor({
    extensions: v6Extensions,
    content: {
      type: 'doc',
      content: [
        {
          type: 'table',
          attrs: { id: 'table', column_widths: [7500, 15000] },
          content: [
            {
              type: 'tableRow',
              attrs: { min_height: 3000 },
              content: [cell('a', 'A', 100), cell('b', 'B', 200)],
            },
            {
              type: 'tableRow',
              attrs: { min_height: 3000 },
              content: [cell('c', 'C', 100), cell('d', 'D', 200)],
            },
          ],
        },
      ],
    },
  })
  registerPlugins(editor)
  const positions: number[] = []
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name === 'tableCell') positions.push(pos)
  })
  editor.commands.setTextSelection(positions[0] + 2)
  return { editor, positions }
}

describe('V6 table commands', () => {
  it('keeps the original width when adding a column and a row', () => {
    const { editor } = createEditor()
    expect(editor.commands.addColumnAfter()).toBe(true)
    expect(editor.commands.addRowAfter()).toBe(true)
    const table = editor.state.doc.firstChild!
    const widths: number[] = table.attrs.column_widths
    expect(widths).toHaveLength(3)
    expect(widths.reduce((a, b) => a + b)).toEqual(22500)
    expect(table.childCount).toBe(3)
    table.forEach((row) =>
      row.forEach((cell, _, i) =>
        expect(cell.attrs.colwidth).toEqual([Math.round(widths[i] / 75)]),
      ),
    )
  })

  it('keeps widths valid when repeatedly appending at the last column', () => {
    const { editor } = createEditor()
    for (let columns = 2; columns < 20; columns++) {
      const target = tableTargetAt(editor)!
      expect(selectTableColumn(editor, { ...target, column: columns - 1 })).toBe(true)
      expect(editor.commands.addColumnAfter()).toBe(true)
      const widths = editor.state.doc.firstChild!.attrs.column_widths as number[]
      expect(widths).toHaveLength(columns + 1)
      expect(Math.min(...widths)).toBeGreaterThanOrEqual(1200)
      expect(widths.reduce((a, b) => a + b)).toBe(Math.max(22500, (columns + 1) * 1200))
    }
  })

  it('moves complete rows atomically', () => {
    const { editor } = createEditor()
    const target = tableTargetAt(editor)!
    expect(moveTableRow(editor, target, 1)).toBe(true)
    const json: any = editor.getJSON()
    expect(json.content[0].content[0].content[0].content[0].content[0].text).toBe('C')
  })

  it('moves columns together with their physical widths', () => {
    const { editor } = createEditor()
    const target = tableTargetAt(editor)!
    expect(moveTableColumn(editor, target, 1)).toBe(true)
    const table: any = editor.getJSON().content?.[0]
    expect(table.attrs.column_widths).toEqual([15000, 7500])
    expect(table.content.map((row: any) => row.content[0].content[0].content[0].text)).toEqual([
      'B',
      'D',
    ])
  })

  it('stores a bounded minimum row height', () => {
    const { editor } = createEditor()
    const target = tableTargetAt(editor)!
    expect(setTableRowMinHeight(editor, target, 1200)).toBe(true)
    let json: any = editor.getJSON()
    expect(json.content[0].content[0].attrs.min_height).toBe(2400)
    expect(setTableRowMinHeight(editor, tableTargetAt(editor)!, 999999)).toBe(true)
    json = editor.getJSON()
    expect(json.content[0].content[0].attrs.min_height).toBe(84189)
  })

  it('keeps outer table size fixed when an internal divider moves', () => {
    const { editor } = createEditor()
    const target = tableTargetAt(editor)!
    expect(resizeTableColumnBoundary(editor, target, 1, 3000)).toBe(true)
    const table: any = editor.getJSON().content?.[0]
    expect(table.attrs.column_widths).toEqual([10500, 12000])
    expect(table.attrs.width).toBe(22500)
    expect(resizeTableColumnBoundary(editor, tableTargetAt(editor)!, 2, 3000)).toBe(true)
    expect((editor.getJSON().content?.[0] as any).attrs.width).toBe(25500)
  })

  it('changes table width only when an outer edge moves', () => {
    const { editor } = createEditor()
    const target = tableTargetAt(editor)!
    expect(resizeTableColumnBoundary(editor, target, 0, 3000)).toBe(true)
    const table: any = editor.getJSON().content?.[0]
    expect(table.attrs.column_widths).toEqual([4500, 15000])
    expect(table.attrs.width).toBe(19500)
  })

  it('keeps total table height fixed when an internal row divider moves', () => {
    const { editor } = createEditor()
    const target = tableTargetAt(editor)!
    expect(resizeTableRowBoundary(editor, target, 1, 600, [2400, 2400])).toBe(true)
    const rows: any[] = (editor.getJSON().content?.[0] as any).content
    expect(rows.map((row) => row.attrs.min_height)).toEqual([3600, 2400])
    expect(rows[0].attrs.min_height + rows[1].attrs.min_height).toBe(6000)
  })

  it('resizes the first and last row at the outer table edges', () => {
    const { editor } = createEditor()
    const target = tableTargetAt(editor)!
    expect(resizeTableRowBoundary(editor, target, 0, 600, [2400, 2400])).toBe(true)
    expect(
      (editor.getJSON().content?.[0] as any).content.map((row: any) => row.attrs.min_height),
    ).toEqual([2400, 3000])
    expect(resizeTableRowBoundary(editor, tableTargetAt(editor)!, 2, 600, [2400, 2400])).toBe(true)
    expect(
      (editor.getJSON().content?.[0] as any).content.map((row: any) => row.attrs.min_height),
    ).toEqual([2400, 3600])
  })

  it('writes a shared border to both cells meeting at the selected edge', () => {
    const { editor } = createEditor()
    const target = tableTargetAt(editor)!
    expect(selectTableCell(editor, target)).toBe(true)
    const border = { color: '#2563EB', width: 100, style: 'dashed' }
    expect(setSelectedCellBorder(editor, 'right', border)).toBe(true)
    const cells: any[] = (editor.getJSON().content?.[0] as any).content[0].content
    expect(cells[0].attrs.border_right).toEqual(border)
    expect(cells[1].attrs.border_left).toEqual(border)
  })

  it('gives every inserted column an independent physical width', () => {
    editor = new Editor({
      extensions: v6Extensions,
      content: { type: 'doc', content: [{ type: 'paragraph' }] },
    })
    registerPlugins(editor)
    editor.commands.insertTable({ rows: 2, cols: 3, withHeaderRow: true })
    const table: any = editor.getJSON().content?.find((node: any) => node.type === 'table')
    expect(
      table.content.flatMap((row: any) => row.content.map((item: any) => item.attrs.colwidth)),
    ).toEqual(Array(6).fill([200]))
  })

  it('selects, merges, splits, and selects the complete table with framework primitives', () => {
    const { editor } = createEditor()
    let target = tableTargetAt(editor)!
    expect(selectTableRow(editor, target)).toBe(true)
    expect(editor.commands.mergeCells()).toBe(true)
    const mergedTable: any = editor.getJSON().content?.[0]
    expect(mergedTable.content[0].content[0].attrs.colspan).toBe(2)
    editor.commands.setTextSelection(target.tablePos + 3)
    expect(editor.commands.splitCell()).toBe(true)
    target = tableTargetAt(editor)!
    expect(selectWholeTable(editor, target)).toBe(true)
    expect(editor.state.selection).toBeInstanceOf(NodeSelection)
  })

  it('registers undo/redo while handling edge insertion and deletion', () => {
    const { editor } = createEditor()
    expect(editor.commands.addRowBefore()).toBe(true)
    expect(editor.commands.addColumnBefore()).toBe(true)
    let table: any = editor.getJSON().content?.[0]
    expect(table.content).toHaveLength(3)
    expect(table.content[0].content).toHaveLength(3)
    expect(editor.extensionManager.extensions.map((extension) => extension.name)).toContain(
      'undoRedo',
    )
    expect(editor.commands.deleteRow()).toBe(true)
    expect(editor.commands.deleteColumn()).toBe(true)
    table = editor.getJSON().content?.[0]
    expect(table.content).toHaveLength(2)
    expect(table.content[0].content).toHaveLength(2)
  })
})

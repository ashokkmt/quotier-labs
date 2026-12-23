import { useEffect, useState, type CSSProperties } from 'react'
import type { BuilderServices } from './builderServices'
import { pageGap } from './pagination'

// flowlayout coordinates and advances are millimetres. Keep text in the DOM at every zoom.
type Line = {
  HardBreak: boolean
  Advance: number
  Runs: Array<{
    Text: string
    FontFamily: string
    FontSizePt: number
    Bold: boolean
    Italic: boolean
    Underline: boolean
    Strike: boolean
    Color: string
    Highlight: string
  }>
}
type Border = { width: number; style: string; color: string }
type Cell = {
  Column: number
  Colspan: number
  Width: number
  Height: number
  Padding: number
  Background: string
  VerticalAlign: string
  Align: CSSProperties['textAlign']
  Lines: Line[]
  BorderTop?: Border
  BorderBottom?: Border
  BorderLeft?: Border
  BorderRight?: Border
}
type Block = {
  ID: string
  Kind: string
  X: number
  Y: number
  Width: number
  Height: number
  TextTop: number
  Lines: Line[]
  FirstLine: number
  Align: CSSProperties['textAlign']
  TableRows: { Cells: Cell[] }[]
  Columns: number[]
  BorderPreset: string
  BorderColor: string
  TableFirst: boolean
  TableLast: boolean
  Source: string
  Alt: string
  ContentHeight: number
  Rotation: number
  Layer: string
  CropTop: number
  CropLeft: number
  CropRight: number
  CropBottom: number
}
export type PreviewPage = { Width: number; Height: number; Blocks: Block[] | null }
type ImageLoader = BuilderServices['GetImageDataURI']
const mm = (n: number) => n + 'mm'

function Lines({
  lines,
  align,
  indent = 0,
}: {
  indent?: number
  lines: Line[]
  align: CSSProperties['textAlign']
}) {
  return lines?.map((line, i) => (
    <div
      key={i}
      style={{
        height: mm(line.Advance),
        lineHeight: mm(line.Advance),
        textIndent: i === 0 ? mm(indent) : undefined,
        whiteSpace: 'pre',
        textAlign: align,
        fontSize: 0,
        fontKerning: 'none',
        fontVariantLigatures: 'none',
        textAlignLast:
          align === 'justify' && !line.HardBreak && i < lines.length - 1 ? 'justify' : undefined,
      }}
    >
      {line.Runs?.map((r, j) => (
        <span
          key={j}
          style={{
            fontFamily: r.FontFamily,
            fontSize: r.FontSizePt + 'pt',
            fontWeight: r.Bold ? 700 : 400,
            fontStyle: r.Italic ? 'italic' : 'normal',
            color: r.Color,
            background: r.Highlight,
            textDecoration: [r.Underline && 'underline', r.Strike && 'line-through']
              .filter(Boolean)
              .join(' '),
          }}
        >
          {r.Text}
        </span>
      ))}
    </div>
  ))
}

function Picture({ block: b, load }: { block: Block; load: ImageLoader }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let active = true
    load(b.Source)
      .then((uri) => {
        if (active) setSrc(uri)
      })
      .catch(() => {
        if (active) setSrc('')
      })
    return () => {
      active = false
    }
  }, [b.Source, load])
  const width = 100 / (1 - b.CropLeft - b.CropRight)
  const height = 100 / (1 - b.CropTop - b.CropBottom)
  return (
    <div
      tabIndex={0}
      className="relative overflow-hidden focus:outline-2 focus:outline-blue-500"
      style={{ height: mm(b.ContentHeight), transform: 'rotate(' + -b.Rotation + 'deg)' }}
    >
      {src ? (
        <img
          alt={b.Alt}
          src={src}
          style={{
            position: 'absolute',
            maxWidth: 'none',
            width: width + '%',
            height: height + '%',
            left: -b.CropLeft * width + '%',
            top: -b.CropTop * height + '%',
          }}
        />
      ) : (
        b.Alt || 'Image unavailable'
      )}
    </div>
  )
}

function Row({ block: b }: { block: Block }) {
  return b.TableRows[0]?.Cells?.map((cell, i) => {
    const border = (side: Border | undefined, edge: boolean) =>
      side
        ? side.width / 100 + 'pt ' + side.style + ' ' + side.color
        : b.BorderPreset === 'all' || (edge && b.BorderPreset === 'outer')
          ? '0.2mm solid ' + b.BorderColor
          : 'none'
    return (
      <div
        key={i}
        role="cell"
        style={{
          position: 'absolute',
          left: mm(b.Columns.slice(0, cell.Column).reduce((a, n) => a + n, 0)),
          width: mm(cell.Width),
          height: mm(cell.Height || b.Height),
          padding: mm(cell.Padding),
          background: cell.Background,
          display: 'flex',
          flexDirection: 'column',
          justifyContent:
            cell.VerticalAlign === 'middle'
              ? 'center'
              : cell.VerticalAlign === 'bottom'
                ? 'end'
                : 'start',
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            borderTop: border(cell.BorderTop, b.TableFirst),
            borderBottom: border(cell.BorderBottom, b.TableLast),
            borderLeft: border(cell.BorderLeft, cell.Column === 0),
            borderRight: border(cell.BorderRight, cell.Column + cell.Colspan === b.Columns.length),
          }}
        />
        <Lines lines={cell.Lines} align={cell.Align} />
      </div>
    )
  })
}

export function PreviewPages({ pages, load }: { pages: PreviewPage[]; load: ImageLoader }) {
  return (
    <div data-allow-selection="" className="flex flex-col text-black" style={{ gap: pageGap }}>
      {pages.map((page, i) => (
        <section
          key={i}
          aria-label={'Page ' + (i + 1)}
          className="relative isolate overflow-hidden bg-white shadow-md"
          style={{ width: mm(page.Width), height: mm(page.Height) }}
        >
          {page.Blocks?.map((b, j) => (
            <div
              key={j}
              style={{
                position: 'absolute',
                left: mm(b.X),
                top: mm(b.Y + b.TextTop),
                width: mm(b.Width),
                zIndex: b.Layer === 'behind' ? -1 : undefined,
              }}
            >
              {b.Kind === 'paragraph' && (
                <Lines indent={b.FirstLine} lines={b.Lines} align={b.Align} />
              )}
              {b.Kind === 'horizontalRule' && <hr style={{ marginTop: '1.5mm' }} />}
              {b.Kind === 'tableRow' && <Row block={b} />}
              {b.Kind === 'image' && <Picture block={b} load={load} />}
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { FileText, Minus, Plus } from 'lucide-react'

GlobalWorkerOptions.workerSrc = worker

export function PdfPages({ data }: { data: Uint8Array }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy>()
  const [page, setPage] = useState(1)
  const [paper, setPaper] = useState({ width: 794, height: 1123 })
  const [fit, setFit] = useState(0.75)
  const [zoom, setZoom] = useState<number | null>(null)
  const [error, setError] = useState(false)
  const scroll = useRef<HTMLDivElement>(null)
  const scale = zoom ?? fit
  useEffect(() => {
    let active = true
    const task = getDocument({ data: data.slice(), useWorkerFetch: false })
    task.promise
      .then(async (doc) => {
        const first = await doc.getPage(1)
        const { width, height } = first.getViewport({ scale: 4 / 3 })
        if (active) {
          setPaper({ width, height })
          setPdf(doc)
          setPage(1)
        }
      })
      .catch(() => {
        if (active) setError(true)
      })
    return () => {
      active = false
      void task.destroy()
    }
  }, [data])
  useEffect(() => {
    const el = scroll.current
    if (!el) return
    const resize = new ResizeObserver(() =>
      setFit(
        Math.max(
          0.1,
          Math.min(1, (el.clientWidth - 48) / paper.width, (el.clientHeight - 72) / paper.height),
        ),
      ),
    )
    resize.observe(el)
    return () => resize.disconnect()
  }, [paper])
  const w = paper.width * scale,
    h = paper.height * scale
  return (
    <>
      <div
        ref={scroll}
        className="min-h-0 flex-1 overflow-auto px-6 py-9"
        aria-label="Printable quotation preview"
        onScroll={(e) =>
          setPage(
            Math.min(
              pdf?.numPages ?? 1,
              1 + Math.floor((e.currentTarget.scrollTop + h / 2) / (h + 24)),
            ),
          )
        }
      >
        {error ? (
          <p role="alert" className="text-center text-destructive">
            Could not display this PDF. Reopen Preview to retry.
          </p>
        ) : pdf ? (
          Array.from({ length: pdf.numPages }, (_, i) => (
            <Page key={i} pdf={pdf} number={i + 1} width={w} height={h} scale={scale} />
          ))
        ) : (
          <p className="text-center">Rendering PDF…</p>
        )}
      </div>
      <footer className="flex h-11 shrink-0 items-center gap-3 border-t bg-card px-4 text-xs text-muted-foreground">
        <FileText size={15} />
        <span>
          Page {page} of {pdf?.numPages ?? 1}
        </span>
        <span className="hidden border-l pl-3 sm:block">
          A4 · {Math.round((paper.width * 25.4) / 96)} × {Math.round((paper.height * 25.4) / 96)} mm
        </span>
        <button className="hidden sm:block border-l pl-3" onClick={() => setZoom(null)}>
          Fit to page
        </button>
        <button
          className="ml-auto grid size-8 place-items-center"
          aria-label="Zoom out"
          disabled={scale <= 0.1}
          onClick={() => setZoom(Math.max(0.1, scale - 0.1))}
        >
          <Minus size={15} />
        </button>
        <button title="Fit to page" onClick={() => setZoom(null)}>
          {Math.round(scale * 100)}%
        </button>
        <button
          className="grid size-8 place-items-center"
          aria-label="Zoom in"
          disabled={scale >= 2}
          onClick={() => setZoom(Math.min(2, scale + 0.1))}
        >
          <Plus size={15} />
        </button>
      </footer>
    </>
  )
}

function Page({
  pdf,
  number,
  width,
  height,
  scale,
}: {
  pdf: PDFDocumentProxy
  number: number
  width: number
  height: number
  scale: number
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [visible, setVisible] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      rootMargin: '500px',
    })
    observer.observe(canvas.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const node = canvas.current!
    if (!visible) {
      node.width = 0
      node.height = 0
      return
    }
    let active = true
    let cancel: (() => void) | undefined
    pdf
      .getPage(number)
      .then(async (page) => {
        if (!active) return
        const viewport = page.getViewport({
          scale: ((scale * 4) / 3) * Math.min(devicePixelRatio, 2),
        })
        node.width = Math.ceil(viewport.width)
        node.height = Math.ceil(viewport.height)
        const render = page.render({ canvas: node, viewport })
        cancel = () => render.cancel()
        await render.promise
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
      cancel?.()
    }
  }, [pdf, number, scale, visible])
  return (
    <div className="mx-auto mb-6 last:mb-0 bg-white shadow-xl" style={{ width, height }}>
      {failed && (
        <p role="alert" className="text-red-800">
          Could not display page {number}.
        </p>
      )}
      <canvas ref={canvas} aria-label={'PDF page ' + number} className="block size-full" />
    </div>
  )
}

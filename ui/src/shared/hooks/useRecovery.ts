import { useLayoutEffect, useEffect, useRef, useState } from 'react'
import type { V6Document } from '@/builder'
import { ClearRecovery, LoadRecovery, SaveRecovery } from '../../../bindings/quotierlabs/internal/transport/wails/apphandler'

// Order checkpoint writes, clears and reads even across a quick close/reopen.
let tail = Promise.resolve()
function enqueue(task: () => Promise<void>) {
  tail = tail.then(task).catch((error) => console.error('Recovery operation failed', error))
  return tail
}

export function newerCheckpoint(
  saved: V6Document,
  updated: string,
  checkpoint: { document: unknown; updated_at: string } | null,
) {
  const doc = checkpoint?.document as V6Document | undefined
  if (
    !checkpoint ||
    !doc ||
    doc.schema_version !== 6 ||
    doc.body?.type !== 'doc' ||
    !doc.settings?.margins
  )
    return null
  if (
    !(Date.parse(checkpoint.updated_at) > Date.parse(updated)) ||
    JSON.stringify(doc) === JSON.stringify(saved)
  )
    return null
  return doc
}

export function useRecovery(id: string, document: V6Document | null, dirty: boolean) {
  const [pending, setPending] = useState<V6Document | null>(null)
  const latest = useRef(document)
  useLayoutEffect(() => {
    latest.current = document
  }, [document])
  const saved = useRef<V6Document | null>(null)
  const checkRecovery = async (doc: V6Document, updated: string) => {
    await enqueue(async () => setPending(newerCheckpoint(doc, updated, await LoadRecovery(id))))
  }
  const choose = (restore: boolean) => {
    if (!restore) void enqueue(() => ClearRecovery(id))
    setPending(null)
  }
  useEffect(() => {
    if (!dirty || pending || !document || !id) return
    const timer = window.setTimeout(() => {
      if (saved.current !== document) void enqueue(() => SaveRecovery(id, JSON.stringify(document)))
    }, 750)
    return () => window.clearTimeout(timer)
  }, [dirty, pending, document, id])
  const clearRecovery = (doc: V6Document) => {
    if (latest.current !== doc) return
    saved.current = doc
    void enqueue(() => ClearRecovery(id))
  }
  return { pending, choose, checkRecovery, clearRecovery }
}

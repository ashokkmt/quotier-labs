import { it, expect } from 'vitest'
import { createBlankV6Document } from '@/builder/v6/model'
import { newerCheckpoint } from './useRecovery'
it('only offers a different, newer V6 draft', () => {
  const a = createBlankV6Document(),
    b = createBlankV6Document()
  const checkpoint = { document: b, updated_at: '2026-05-03' }
  expect(newerCheckpoint(a, '2026-05-01', checkpoint)).toBe(b)
  expect(newerCheckpoint(a, '2026-05-04', checkpoint)).toBeNull()
  expect(newerCheckpoint(b, '2026-05-01', checkpoint)).toBeNull()
  expect(newerCheckpoint(a, '2026-05-01', null)).toBeNull()
})

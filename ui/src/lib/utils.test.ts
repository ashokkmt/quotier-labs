import { describe, expect, it } from 'vitest'
import { errorMessage, isCancelledError } from './utils'

describe('isCancelledError', () => {
  it('recognizes Wails dialog and backup cancellation errors', () => {
    expect(isCancelledError('RuntimeError: dialog error: cancelled by user')).toBe(true)
    expect(isCancelledError(new Error('backup cancelled'))).toBe(true)
    expect(isCancelledError(new Error('restore cancelled'))).toBe(true)
    expect(isCancelledError(new Error('backup location selection cancelled'))).toBe(true)
    expect(isCancelledError('Selection canceled')).toBe(true)
  })

  it('returns false for real failures', () => {
    expect(isCancelledError(new Error('disk full'))).toBe(false)
    expect(isCancelledError('RuntimeError: permission denied')).toBe(false)
    expect(isCancelledError(null)).toBe(false)
  })
})

describe('errorMessage', () => {
  it('strips RuntimeError prefix and falls back on empty messages', () => {
    expect(errorMessage('RuntimeError: permission denied')).toBe('permission denied')
    expect(errorMessage(new Error('failed to read PDF'))).toBe('failed to read PDF')
    expect(errorMessage('', 'Fallback error')).toBe('Fallback error')
  })
})

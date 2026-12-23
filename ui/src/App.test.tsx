import { afterEach, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { Sidebar } from './layouts/Sidebar'
vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({}) }))
afterEach(() => vi.unstubAllGlobals())
it('keeps the business screens accessible in both sidebar sizes', () => {
  vi.stubGlobal('localStorage', { getItem: () => null })
  for (const collapsed of [false, true]) {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <Sidebar collapsed={collapsed} />
      </MemoryRouter>,
    )
    expect(Array.from(html.matchAll(/href="([^"]+)"/g), (m) => m[1])).toEqual([
      '/',
      '/quotations',
      '/analytics',
      '/customers',
      '/products',
      '/company',
      '/settings',
    ])
  }
})

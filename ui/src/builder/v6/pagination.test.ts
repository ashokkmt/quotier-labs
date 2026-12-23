import { fitImage } from './imageGeometry'
import { expect, it } from 'vitest'
import { gapBefore, type PageMap } from './pagination'
it('reserves unused body, footer, page gap and next header once', () => {
  const map = {
    pageHeight: 75000,
    ranges: [
      { page: 1, y: 60000, height: 7500 },
      { page: 2, y: 7500 },
    ],
  } as PageMap
  expect(gapBefore(map, 1)).toBe(212)
})

it('fits tall and rotated assets without stretching', () => {
  expect(fitImage(2000, 8000, 5000, 4000)).toEqual({ width: 1000, height: 4000 })
  expect(fitImage(8000, 2000, 5000, 4000, 90)).toEqual({ width: 4000, height: 1000 })
})

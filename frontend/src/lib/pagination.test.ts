import { describe, expect, it } from 'vitest'
import { paginate } from './pagination'

const items = Array.from({ length: 20 }, (_, index) => index)

describe('paginate', () => {
  it('returns the requested page and the total page count', () => {
    expect(paginate(items, 0, 9)).toEqual({
      content: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      page: 0,
      totalPages: 3,
    })
    expect(paginate(items, 2, 9)).toEqual({ content: [18, 19], page: 2, totalPages: 3 })
  })

  it('clamps pages past the end to the last page', () => {
    expect(paginate(items, 7, 9)).toEqual({ content: [18, 19], page: 2, totalPages: 3 })
  })

  it('clamps negative and non-numeric pages to the first page', () => {
    expect(paginate(items, -3, 9).page).toBe(0)
    expect(paginate(items, Number.NaN, 9).page).toBe(0)
  })

  it('handles an empty list', () => {
    expect(paginate([], 4, 9)).toEqual({ content: [], page: 0, totalPages: 0 })
  })

  it('treats a size below one as one item per page', () => {
    expect(paginate([1, 2], 1, 0)).toEqual({ content: [2], page: 1, totalPages: 2 })
  })
})

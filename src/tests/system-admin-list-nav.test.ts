import { describe, expect, it } from 'vitest'
import {
  buildDetailHref,
  buildListHref,
  neighborWindow,
  parseListContext,
  resolveNeighbors,
} from '@/lib/system-admin-list-nav'

describe('system-admin list nav', () => {
  it('parses pos and drops empty filters', () => {
    expect(parseListContext({ pos: '21', q: 'abc', status: '' }, ['q', 'status'])).toEqual({
      pos: 21,
      filters: { q: 'abc' },
    })
    expect(parseListContext({ pos: '-1' }, ['q']).pos).toBeNull()
    expect(parseListContext({ pos: 'x' }, ['q']).pos).toBeNull()
  })

  it('fetches one item on each side', () => {
    expect(neighborWindow(0)).toEqual({ offset: 0, limit: 2 })
    expect(neighborWindow(5)).toEqual({ offset: 4, limit: 3 })
  })

  it('resolves prev/next around the current id', () => {
    expect(resolveNeighbors(50, 5, { offset: 4, ids: [60, 50, 40] })).toEqual({
      prev: { id: 60, pos: 4 },
      next: { id: 40, pos: 6 },
    })
    expect(resolveNeighbors(60, 0, { offset: 0, ids: [60, 50] })).toEqual({
      prev: null,
      next: { id: 50, pos: 1 },
    })
    expect(resolveNeighbors(10, 9, { offset: 8, ids: [20, 10] })).toEqual({
      prev: { id: 20, pos: 8 },
      next: null,
    })
  })

  it('treats the item that moved up as next when the current one left the filter', () => {
    // owner 50 was approved while filtering status=pending -> 40 moved into pos 5
    expect(resolveNeighbors(50, 5, { offset: 4, ids: [60, 40, 30] })).toEqual({
      prev: { id: 60, pos: 4 },
      next: { id: 40, pos: 5 },
    })
  })

  it('builds the list href with page and filters', () => {
    expect(buildListHref('/admin/shop-owners', { pos: 45, filters: { status: 'pending' } }, 20)).toBe(
      '/admin/shop-owners?page=3&status=pending',
    )
    expect(buildListHref('/admin/shop-owners', { pos: 3, filters: {} }, 20)).toBe('/admin/shop-owners')
    expect(buildListHref('/admin/shop-owners', { pos: null, filters: { q: 'a b' } }, 20)).toBe(
      '/admin/shop-owners?q=a+b',
    )
  })

  it('builds the detail href with list context', () => {
    expect(buildDetailHref('/admin/shop-owners/{id}/edit', 7, 12, { q: '', status: 'approved' })).toBe(
      '/admin/shop-owners/7/edit?pos=12&status=approved',
    )
  })
})

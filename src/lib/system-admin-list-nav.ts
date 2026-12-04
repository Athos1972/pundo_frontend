// List context for system-admin detail pages: prev/next paging and the way back to the
// list page the admin came from. The list link carries `pos` (absolute 0-based index in
// the filtered list) plus the list filters; the detail page derives everything from that.

/** page size of /admin/shop-owners — list and detail page must agree on it */
export const SHOP_OWNERS_LIST_LIMIT = 20

export interface ListContext {
  pos: number | null
  /** list filters (q, status, …) — empty values are dropped */
  filters: Record<string, string>
}

export interface NeighborWindow {
  /** offset the window was fetched with */
  offset: number
  ids: number[]
}

export interface Neighbors {
  prev: { id: number; pos: number } | null
  next: { id: number; pos: number } | null
}

export function parseListContext(
  sp: Record<string, string | string[] | undefined>,
  filterKeys: string[],
): ListContext {
  const rawPos = typeof sp.pos === 'string' ? Number(sp.pos) : NaN
  const pos = Number.isInteger(rawPos) && rawPos >= 0 ? rawPos : null
  const filters: Record<string, string> = {}
  for (const k of filterKeys) {
    const v = sp[k]
    if (typeof v === 'string' && v) filters[k] = v
  }
  return { pos, filters }
}

/** Window to fetch around `pos`: the item itself plus one on each side. */
export function neighborWindow(pos: number): { offset: number; limit: number } {
  const offset = Math.max(0, pos - 1)
  return { offset, limit: pos - offset + 2 }
}

/**
 * Finds prev/next around the current id. If the current item is no longer in the
 * filtered list (e.g. its status changed while filtering by status), the item that
 * moved up into `pos` is the next one.
 */
export function resolveNeighbors(currentId: number, pos: number, win: NeighborWindow): Neighbors {
  const at = (p: number) => {
    const id = win.ids[p - win.offset]
    return p >= 0 && id !== undefined ? { id, pos: p } : null
  }
  const idx = win.ids.indexOf(currentId)
  if (idx >= 0) {
    const p = win.offset + idx
    return { prev: at(p - 1), next: at(p + 1) }
  }
  return { prev: at(pos - 1), next: at(pos) }
}

export function buildListHref(baseHref: string, ctx: ListContext, limit: number): string {
  const qs = new URLSearchParams()
  if (ctx.pos != null) {
    const page = Math.floor(ctx.pos / limit) + 1
    if (page > 1) qs.set('page', String(page))
  }
  for (const [k, v] of Object.entries(ctx.filters)) qs.set(k, v)
  const s = qs.toString()
  return s ? `${baseHref}?${s}` : baseHref
}

export function buildDetailHref(
  template: string,
  id: number,
  pos: number,
  filters: Record<string, string>,
): string {
  const qs = new URLSearchParams()
  qs.set('pos', String(pos))
  for (const [k, v] of Object.entries(filters)) if (v) qs.set(k, v)
  return `${template.replace('{id}', String(id))}?${qs.toString()}`
}

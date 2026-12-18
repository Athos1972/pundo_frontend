import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getLangServer } from '@/lib/lang'
import { tSysAdmin } from '@/lib/system-admin-translations'
import { getShopOwner, getShopOwners } from '@/lib/system-admin-api'
import {
  SHOP_OWNERS_LIST_LIMIT,
  buildDetailHref,
  buildListHref,
  neighborWindow,
  parseListContext,
  resolveNeighbors,
} from '@/lib/system-admin-list-nav'
import type { Neighbors } from '@/lib/system-admin-list-nav'
import { ShopOwnerEditForm } from './ShopOwnerEditForm'
import { SHOP_OWNER_FILTER_KEYS, cleanDay } from '@/lib/system-admin-owner-filters'

const LIST_HREF = '/admin/shop-owners'
const DETAIL_HREF = '/admin/shop-owners/{id}/edit'

interface PageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function EditShopOwnerPage({ params, searchParams }: PageProps) {
  const { id } = await params
  const ctx = parseListContext((await searchParams) ?? {}, [...SHOP_OWNER_FILTER_KEYS])
  const lang = await getLangServer()
  const tr = tSysAdmin(lang)
  const owner = await getShopOwner(Number(id)).catch(() => null)
  if (!owner) notFound()

  // Prev/next in the same order and filter as the list the admin came from
  let neighbors: Neighbors = { prev: null, next: null }
  let total = 0
  let currentPos: number | null = null
  if (ctx.pos != null) {
    const win = neighborWindow(ctx.pos)
    const data = await getShopOwners({
      q: ctx.filters.q,
      status: ctx.filters.status,
      signup_source: ctx.filters.signup_source,
      registered_from: cleanDay(ctx.filters.registered_from),
      registered_to: cleanDay(ctx.filters.registered_to),
      limit: win.limit,
      offset: win.offset,
    }).catch(() => null)
    if (data) {
      const ids = data.items.map((o) => o.id)
      neighbors = resolveNeighbors(owner.id, ctx.pos, { offset: win.offset, ids })
      total = data.total
      const idx = ids.indexOf(owner.id)
      currentPos = idx >= 0 ? win.offset + idx : null
    }
  }
  const listHref = buildListHref(LIST_HREF, { ...ctx, pos: currentPos ?? ctx.pos }, SHOP_OWNERS_LIST_LIMIT)
  const navClass =
    'px-3 py-1.5 text-xs font-medium border border-gray-300 rounded-lg hover:bg-gray-50 text-gray-700'
  const navDisabledClass =
    'px-3 py-1.5 text-xs font-medium border border-gray-200 rounded-lg text-gray-300 cursor-not-allowed'

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-gray-900">{tr.nav_shop_owners} — {owner.name}</h1>
        <nav className="flex items-center gap-2" data-testid="owner-detail-nav">
          <Link href={listHref} className={navClass} data-testid="owner-back-to-list">
            {tr.owner_back_to_list}
          </Link>
          {ctx.pos != null && (
            <>
              {neighbors.prev ? (
                <Link
                  href={buildDetailHref(DETAIL_HREF, neighbors.prev.id, neighbors.prev.pos, ctx.filters)}
                  className={navClass}
                  data-testid="owner-nav-prev"
                >
                  <span aria-hidden="true">← </span>{tr.owner_nav_prev}
                </Link>
              ) : (
                <span className={navDisabledClass} aria-disabled="true">
                  <span aria-hidden="true">← </span>{tr.owner_nav_prev}
                </span>
              )}
              {currentPos != null && total > 0 && (
                <span className="text-xs text-gray-500" data-testid="owner-nav-position">
                  {tr.owner_nav_position.replace('{n}', String(currentPos + 1)).replace('{total}', String(total))}
                </span>
              )}
              {neighbors.next ? (
                <Link
                  href={buildDetailHref(DETAIL_HREF, neighbors.next.id, neighbors.next.pos, ctx.filters)}
                  className={navClass}
                  data-testid="owner-nav-next"
                >
                  {tr.owner_nav_next}<span aria-hidden="true"> →</span>
                </Link>
              ) : (
                <span className={navDisabledClass} aria-disabled="true">
                  {tr.owner_nav_next}<span aria-hidden="true"> →</span>
                </span>
              )}
            </>
          )}
        </nav>
      </div>
      <ShopOwnerEditForm key={owner.id} owner={owner} tr={tr} backHref={listHref} />
    </div>
  )
}

// /admin/shop-owners: list filters shared by the list page and the detail page's prev/next paging
// (both must query the backend with the same filters). F7800 Vanity-URLs & Kampagnen-Zuordnung added
// the campaign source and the registration-date range.

/** query keys of the shop-owner list that the detail page carries along */
export const SHOP_OWNER_FILTER_KEYS = ['q', 'status', 'signup_source', 'registered_from', 'registered_to'] as const

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

/** only a plain YYYY-MM-DD reaches the backend (date inputs deliver exactly that) */
export function cleanDay(v: string | undefined | null): string | undefined {
  return v && ISO_DAY.test(v) ? v : undefined
}

/** registration timestamp as a Cyprus calendar day (YYYY-MM-DD), the unit the date filter uses */
export function formatCyprusDay(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Nicosia', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

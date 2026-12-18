// ─── System-Admin — Server-side API Client ────────────────────────────────────
// IMPORTANT: Server-side only. Reads the admin_token cookie via next/headers.
// For client-side mutations, use /api/admin/[...path] route handler instead.
// NEVER import this file from client components ('use client').

import { cookies } from 'next/headers'
import type {
  SysAdminUser,
  PaginatedResponse,
  SysAdminShop,
  SysAdminShopType,
  SysAdminShopOwner,
  SysAdminItem,
  SysAdminItemAttribute,
  SysAdminCategory,
  SysAdminCategoryAttributeDef,
  SysAdminCategoryTranslation,
  SysAdminBrand,
  SysAdminOffer,
  SysAdminShopOwnerOffer,
  SysAdminScrapeRun,
  SysAdminScrapeRunDetail,
  SysAdminApiKey,
  SysAdminSocialLinkRule,
  SocialLinkRuleCategory,
  SysAdminItemDomainMapping,
  SysAdminItemDomainMappingCreate,
  MappingGapEntry,
  CrmOrgListItem,
  CrmOrgSearchHit,
  CrmOrgDetail,
  CrmOutreachRecipient,
  CrmConfigOut,
  CrmPerson,
  CrmReviewItemOut,
  CrmReviewCategory,
  CrmLeadState,
  SysAdminReview,
  SysAdminCategoryReviewItem,
  SysAdminReviewAuditEntry,
  SysAdminUnmoderatedPhoto,
  SysAdminClaimListItem,
  SysAdminClaimSummary,
  SysAdminClaimDetail,
  SysAdminMatchingCheck,
  SysAdminShopOwnerOverview,
  SysAdminSignupSourceCount,
} from '@/types/system-admin'

// Keep deprecated aliases available in this file so existing callers still compile
type SysAdminProduct = SysAdminItem
type SysAdminProductAttribute = SysAdminItemAttribute

const BACKEND = process.env.BACKEND_URL ?? 'http://localhost:8000'
const BASE = `${BACKEND}/api/v1/admin`

export interface SysAdminPrivacyCase {
  id: string
  case_number: string
  brand: string
  right: string
  channel: string
  language: string
  status: string
  identity_state: string
  received_at: string
  deadline_at: string | null
  extended_deadline_at: string | null
  assigned_admin_id: number | null
  deadline_signal?: 'green' | 'amber' | 'red' | null
}

export interface SysAdminPrivacyCaseDetail {
  case: SysAdminPrivacyCase
  contact: string | null
  categories: Array<{ id: string; count: number | null; state: 'counted' | 'in_c2'; strategy: string; reason: string | null }>
  correction_note: string | null
  correction_noted_by: number | null
  correction_noted_at: string | null
  events: Array<{ sequence: number; action: string; outcome: string; reason_code: string | null; actor_kind: string | null; actor_id: string | null; occurred_at: string }>
}

export interface SysAdminPrivacyMetrics {
  open: number
  by_right: Record<string, number>
  median_duration_hours: number | null
  overdue: number
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const store = await cookies()
  const token = store.get('admin_token')?.value

  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  })

  if (res.status === 401) throw new Error('UNAUTHORIZED')
  if (res.status === 403) throw new Error('FORBIDDEN')
  if (!res.ok) throw new Error(`API_ERROR:${res.status}`)

  return res.json() as Promise<T>
}

function buildQs(params: Record<string, string | number | boolean | undefined | null>): string {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v != null && v !== '') qs.set(k, String(v))
  }
  const s = qs.toString()
  return s ? `?${s}` : ''
}

// ─── Auth ──────────────────────────────────────────────────────────────────────
export async function getAdminMe(): Promise<SysAdminUser> {
  return apiFetch<SysAdminUser>('/auth/me')
}

export function getPrivacyCases(params: { status?: string; right?: string; brand?: string; limit?: number; offset?: number } = {}): Promise<PaginatedResponse<SysAdminPrivacyCase>> {
  return apiFetch<PaginatedResponse<SysAdminPrivacyCase>>(`/privacy-requests${buildQs(params)}`)
}

export function getPrivacyCase(id: string): Promise<SysAdminPrivacyCaseDetail> {
  return apiFetch<SysAdminPrivacyCaseDetail>(`/privacy-requests/${encodeURIComponent(id)}`)
}

export function getPrivacyMetrics(): Promise<SysAdminPrivacyMetrics> {
  return apiFetch<SysAdminPrivacyMetrics>('/privacy-metrics')
}

// ─── Shops ─────────────────────────────────────────────────────────────────────
export async function getShops(
  params: { q?: string; id?: number; status?: string; shop_type_id?: number; limit?: number; offset?: number } = {},
): Promise<PaginatedResponse<SysAdminShop>> {
  return apiFetch<PaginatedResponse<SysAdminShop>>(`/shops${buildQs(params)}`)
}

export async function getShop(id: number): Promise<SysAdminShop> {
  return apiFetch<SysAdminShop>(`/shops/${id}`)
}

export async function getScrapeRuns(
  params: { shop_id?: number; target_url?: string; status?: string; run_type?: string; limit?: number; offset?: number } = {},
): Promise<PaginatedResponse<SysAdminScrapeRun>> {
  return apiFetch<PaginatedResponse<SysAdminScrapeRun>>(`/scrape-runs${buildQs(params)}`)
}

export async function getScrapeRun(id: string): Promise<SysAdminScrapeRunDetail> {
  return apiFetch<SysAdminScrapeRunDetail>(`/scrape-runs/${encodeURIComponent(id)}`)
}

export async function getShopScrapeRuns(shopId: number, limit = 20): Promise<SysAdminScrapeRun[]> {
  return apiFetch<SysAdminScrapeRun[]>(`/shops/${shopId}/scrape-runs${buildQs({ limit })}`)
}

// ─── Shop Types ────────────────────────────────────────────────────────────────
export async function getShopTypes(
  params: { q?: string; limit?: number; offset?: number } = {},
): Promise<PaginatedResponse<SysAdminShopType>> {
  return apiFetch<PaginatedResponse<SysAdminShopType>>(`/shop-types${buildQs(params)}`)
}

export async function getShopType(id: number): Promise<SysAdminShopType> {
  return apiFetch<SysAdminShopType>(`/shop-types/${id}`)
}

// ─── Shop Owners ───────────────────────────────────────────────────────────────
export async function getShopOwners(
  params: {
    q?: string
    status?: string
    /** F7800: campaign source, or SIGNUP_SOURCE_DIRECT for registrations without one */
    signup_source?: string
    /** F7800: YYYY-MM-DD, calendar days in Cyprus, both inclusive */
    registered_from?: string
    registered_to?: string
    limit?: number
    offset?: number
  } = {},
): Promise<PaginatedResponse<SysAdminShopOwner>> {
  return apiFetch<PaginatedResponse<SysAdminShopOwner>>(`/shop-owners${buildQs(params)}`)
}

/** F7800: filter value for registrations without a campaign source (backend SIGNUP_SOURCE_DIRECT) */
export const SIGNUP_SOURCE_DIRECT = '__direct__'

/** F7800: campaign sources with registration counts, for the list filter */
export async function getSignupSources(): Promise<SysAdminSignupSourceCount[]> {
  return apiFetch<SysAdminSignupSourceCount[]>('/shop-owners/signup-sources')
}

export async function getShopOwner(id: number): Promise<SysAdminShopOwner> {
  return apiFetch<SysAdminShopOwner>(`/shop-owners/${id}`)
}

// ─── Products ──────────────────────────────────────────────────────────────────
export async function getProducts(
  params: { q?: string; id?: number; category_id?: number; brand_id?: number; limit?: number; offset?: number } = {},
): Promise<PaginatedResponse<SysAdminProduct>> {
  return apiFetch<PaginatedResponse<SysAdminProduct>>(`/products${buildQs(params)}`)
}

export async function getProduct(id: number): Promise<SysAdminProduct> {
  return apiFetch<SysAdminProduct>(`/products/${id}`)
}

export async function getProductAttributes(productId: number): Promise<SysAdminProductAttribute[]> {
  return apiFetch<SysAdminProductAttribute[]>(`/products/${productId}/attributes`)
}

// ─── Categories ────────────────────────────────────────────────────────────────
export async function getCategories(
  params: { q?: string; id?: number; taxonomy_type?: string; parent_id?: number | null; limit?: number; offset?: number } = {},
): Promise<PaginatedResponse<SysAdminCategory>> {
  return apiFetch<PaginatedResponse<SysAdminCategory>>(`/categories${buildQs(params)}`)
}

export async function getCategory(id: number): Promise<SysAdminCategory> {
  return apiFetch<SysAdminCategory>(`/categories/${id}`)
}

export async function getCategoryAttributeDefs(
  categoryId: number,
): Promise<SysAdminCategoryAttributeDef[]> {
  return apiFetch<SysAdminCategoryAttributeDef[]>(`/categories/${categoryId}/attribute-definitions`)
}

export async function getCategoryTranslations(
  categoryId: number,
): Promise<SysAdminCategoryTranslation[]> {
  return apiFetch<SysAdminCategoryTranslation[]>(`/categories/${categoryId}/translations`)
}

// ─── Brands ────────────────────────────────────────────────────────────────────
export async function getBrands(
  params: { q?: string; id?: number; limit?: number; offset?: number } = {},
): Promise<PaginatedResponse<SysAdminBrand>> {
  return apiFetch<PaginatedResponse<SysAdminBrand>>(`/brands${buildQs(params)}`)
}

export async function getBrand(id: number): Promise<SysAdminBrand> {
  return apiFetch<SysAdminBrand>(`/brands/${id}`)
}

// ─── Offers ────────────────────────────────────────────────────────────────────
export async function getOffers(
  params: { q?: string; shop_id?: number; shop_listing_id?: number; sku?: string; product_id?: number; is_available?: boolean; limit?: number; offset?: number } = {},
): Promise<PaginatedResponse<SysAdminOffer>> {
  return apiFetch<PaginatedResponse<SysAdminOffer>>(`/offers${buildQs(params)}`)
}

export async function getOffer(id: number): Promise<SysAdminOffer> {
  return apiFetch<SysAdminOffer>(`/offers/${id}`)
}

// ─── Shop Owner Offers ─────────────────────────────────────────────────────────
export async function getShopOwnerOffers(
  params: { q?: string; shop_id?: number; limit?: number; offset?: number } = {},
): Promise<PaginatedResponse<SysAdminShopOwnerOffer>> {
  return apiFetch<PaginatedResponse<SysAdminShopOwnerOffer>>(`/shop-owner-offers${buildQs(params)}`)
}

export async function getShopOwnerOffer(id: number): Promise<SysAdminShopOwnerOffer> {
  return apiFetch<SysAdminShopOwnerOffer>(`/shop-owner-offers/${id}`)
}

// ─── API Keys ──────────────────────────────────────────────────────────────────
export async function getApiKeys(
  params: { q?: string; limit?: number; offset?: number } = {},
): Promise<PaginatedResponse<SysAdminApiKey>> {
  return apiFetch<PaginatedResponse<SysAdminApiKey>>(`/api-keys${buildQs(params)}`)
}

// ─── Helper lists for form selects ────────────────────────────────────────────
const ALL_PAGE_SIZE = 1000
const ALL_MAX_PAGES = 50

/** Offset-loop over a paginated list endpoint until `total` is reached (B8200-004). */
async function fetchAllPages<T>(
  fetchPage: (p: { limit: number; offset: number }) => Promise<PaginatedResponse<T>>,
): Promise<T[]> {
  const out: T[] = []
  for (let page = 0; page < ALL_MAX_PAGES; page++) {
    const res = await fetchPage({ limit: ALL_PAGE_SIZE, offset: page * ALL_PAGE_SIZE })
    out.push(...res.items)
    if (res.items.length < ALL_PAGE_SIZE || out.length >= res.total) break
  }
  return out
}

/** Name lookups for the ids on one page (B8200-004): a few requests by id instead of loading thousands of rows. */
export async function getBrandsByIds(ids: Array<number | null | undefined>): Promise<SysAdminBrand[]> {
  const unique = [...new Set(ids.filter((i): i is number => typeof i === 'number'))]
  const found = await Promise.all(unique.map((id) => getBrands({ id, limit: 1 }).then((r) => r.items[0]).catch(() => undefined)))
  return found.filter((b): b is SysAdminBrand => !!b)
}

export async function getCategoriesByIds(ids: Array<number | null | undefined>): Promise<SysAdminCategory[]> {
  const unique = [...new Set(ids.filter((i): i is number => typeof i === 'number'))]
  const found = await Promise.all(unique.map((id) => getCategories({ id, limit: 1 }).then((r) => r.items[0]).catch(() => undefined)))
  return found.filter((c): c is SysAdminCategory => !!c)
}

export function getAllShopTypes(): Promise<SysAdminShopType[]> {
  return fetchAllPages((p) => getShopTypes(p))
}

export function getAllCategories(): Promise<SysAdminCategory[]> {
  return fetchAllPages((p) => getCategories(p))
}

export function getAllBrands(): Promise<SysAdminBrand[]> {
  return fetchAllPages((p) => getBrands(p))
}

export function getAllShops(): Promise<SysAdminShop[]> {
  return fetchAllPages((p) => getShops(p))
}

export function getAllProducts(): Promise<SysAdminProduct[]> {
  return fetchAllPages((p) => getProducts(p))
}

// ─── Social-Link Rules ────────────────────────────────────────────────────────

export async function getSocialLinkRules(
  params: { q?: string; category?: SocialLinkRuleCategory; source?: string; limit?: number; offset?: number } = {},
): Promise<PaginatedResponse<SysAdminSocialLinkRule>> {
  return apiFetch<PaginatedResponse<SysAdminSocialLinkRule>>(`/social-link-rules${buildQs(params)}`)
}

export async function getSocialLinkRuleCategories(): Promise<{ categories: SocialLinkRuleCategory[] }> {
  return apiFetch<{ categories: SocialLinkRuleCategory[] }>('/social-link-rules/categories')
}

// ─── Item-Domain Mappings ─────────────────────────────────────────────────────

export async function getItemDomainMappings(
  params: { domain?: string; specialty?: string; limit?: number; offset?: number } = {},
): Promise<PaginatedResponse<SysAdminItemDomainMapping>> {
  return apiFetch<PaginatedResponse<SysAdminItemDomainMapping>>(`/item-domain-mappings${buildQs(params)}`)
}

export async function getItemDomainMapping(id: number): Promise<SysAdminItemDomainMapping> {
  return apiFetch<SysAdminItemDomainMapping>(`/item-domain-mappings/${id}`)
}

export async function createItemDomainMapping(
  data: SysAdminItemDomainMappingCreate,
): Promise<SysAdminItemDomainMapping> {
  return apiFetch<SysAdminItemDomainMapping>('/item-domain-mappings', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export async function updateItemDomainMapping(
  id: number,
  data: Partial<SysAdminItemDomainMappingCreate>,
): Promise<SysAdminItemDomainMapping> {
  return apiFetch<SysAdminItemDomainMapping>(`/item-domain-mappings/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

export async function deleteItemDomainMapping(id: number): Promise<void> {
  await apiFetch<void>(`/item-domain-mappings/${id}`, { method: 'DELETE' })
}

// ─── CRM (F7600) ──────────────────────────────────────────────────────────────
// Reads for Server Components. Every CRM write (POST/PATCH/PUT/DELETE: relations, channels incl. move, lead actions,
// legal tier, outreach approve/send, review resolve, persons, config) runs in the browser through `crmFetch.ts` and the
// proxy /api/admin/[...path]; the route table for that is `components/system-admin/crm/crmPaths.ts`.

export async function getCrmOrgs(
  params: { q?: string; lead_state?: CrmLeadState; lead_only?: boolean; owner_id?: number; limit?: number; offset?: number } = {},
): Promise<PaginatedResponse<CrmOrgListItem>> {
  return apiFetch<PaginatedResponse<CrmOrgListItem>>(`/crm/orgs${buildQs(params)}`)
}

/** Type-ahead search (`q` of at least 2 characters). `parent_candidates_only` hides organisations that already have a head office. */
export async function getCrmOrgSearch(
  params: { q: string; parent_candidates_only?: boolean; exclude_id?: number; limit?: number; offset?: number },
): Promise<PaginatedResponse<CrmOrgSearchHit>> {
  return apiFetch<PaginatedResponse<CrmOrgSearchHit>>(`/crm/orgs/search${buildQs(params)}`)
}

export async function getCrmOrg(id: number): Promise<CrmOrgDetail> {
  return apiFetch<CrmOrgDetail>(`/crm/orgs/${id}`)
}

/** Recipients the outreach composer may offer (default first); locked, ended and recipient-less people are already left out. */
export async function getCrmOrgRecipients(orgId: number): Promise<CrmOutreachRecipient[]> {
  return apiFetch<CrmOutreachRecipient[]>(`/crm/orgs/${orgId}/outreach/recipients`)
}

export async function getCrmConfig(): Promise<CrmConfigOut> {
  return apiFetch<CrmConfigOut>('/crm/config')
}

export async function getCrmPersons(params: { q?: string; limit?: number; offset?: number } = {}): Promise<PaginatedResponse<CrmPerson>> {
  return apiFetch<PaginatedResponse<CrmPerson>>(`/crm/persons${buildQs(params)}`)
}

export async function getCrmPerson(id: number): Promise<CrmPerson> {
  return apiFetch<CrmPerson>(`/crm/persons/${id}`)
}

/** Items to check by category; computed categories (`relations_without_role`, `persons_name_parts`) have `id: null`. */
export async function getCrmReview(
  params: { category: CrmReviewCategory; limit?: number; offset?: number },
): Promise<PaginatedResponse<CrmReviewItemOut>> {
  return apiFetch<PaginatedResponse<CrmReviewItemOut>>(`/crm/review${buildQs(params)}`)
}

/**
 * Fetch the auto-assign gap report.
 *
 * Backend returns:
 *   { uncovered_domains: [{domain_id, domain_slug, auto_assign_count}],
 *     uncovered_specialties: [{specialty_id, specialty_slug, auto_assign_count}] }
 *
 * We normalise to a flat MappingGapEntry[] so the page can filter uniformly.
 */
export async function getMappingGaps(): Promise<MappingGapEntry[]> {
  const raw = await apiFetch<{
    uncovered_domains?: Array<{ domain_id: number; domain_slug: string; auto_assign_count: number }>
    uncovered_specialties?: Array<{ specialty_id: number; specialty_slug: string; auto_assign_count: number }>
  }>('/item-domain-mappings/gap-report')

  const domainEntries: MappingGapEntry[] = (raw.uncovered_domains ?? []).map((d) => ({
    kind: 'domain',
    slug: d.domain_slug ?? null,
    domain_id: d.domain_id,
    specialty_id: null,
    onboarding_domain_id: d.domain_id,
    onboarding_domain_slug: d.domain_slug ?? null,
    specialty_slug: null,
    auto_assign_item_count: d.auto_assign_count,
  }))

  const specialtyEntries: MappingGapEntry[] = (raw.uncovered_specialties ?? []).map((s) => ({
    kind: 'specialty',
    slug: s.specialty_slug ?? null,
    domain_id: null,
    specialty_id: s.specialty_id,
    onboarding_domain_id: null,
    onboarding_domain_slug: null,
    specialty_slug: s.specialty_slug ?? null,
    auto_assign_item_count: s.auto_assign_count,
  }))

  return [...domainEntries, ...specialtyEntries]
}

// ─── Review moderation (F5930) ────────────────────────────────────────────────

export type ReviewListParams = {
  has_reports?: boolean
  report_source?: 'customer' | 'shop_owner'
  is_visible?: boolean
  limit?: number
  offset?: number
}

/** GET /api/v1/admin/reviews — a plain list (no paging wrapper). `lang` selects the language of the names. */
export async function getReviews(params: ReviewListParams = {}, lang = 'en'): Promise<SysAdminReview[]> {
  return apiFetch<SysAdminReview[]>(`/reviews${buildQs(params)}`, { headers: { 'Accept-Language': lang } })
}

/** GET /api/v1/admin/reviews/photos/unmoderated (F3700) — photos without a moderation result, oldest first. */
export async function getUnmoderatedPhotos(
  params: { min_age_minutes?: number; limit?: number; offset?: number } = {},
): Promise<SysAdminUnmoderatedPhoto[]> {
  return apiFetch<SysAdminUnmoderatedPhoto[]>(`/reviews/photos/unmoderated${buildQs(params)}`)
}

/** GET /api/v1/admin/reviews/{id}/audit-log */
export async function getReviewAuditLog(id: number | string): Promise<SysAdminReviewAuditEntry[]> {
  return apiFetch<SysAdminReviewAuditEntry[]>(`/reviews/${id}/audit-log`)
}

// ─── Claims (F5970) ───────────────────────────────────────────────────────────
// Mutations (callback, verify, accept, reject, assign-owner) run in the browser through /api/admin/...

export type ClaimListParams = {
  status?: string
  kind?: string
  source?: string
  shop_id?: number
  sort?: 'age' | 'proof'
  limit?: number
  offset?: number
}

/** GET /api/v1/admin/claim-requests */
export async function getClaimRequests(
  params: ClaimListParams = {},
): Promise<PaginatedResponse<SysAdminClaimListItem>> {
  return apiFetch<PaginatedResponse<SysAdminClaimListItem>>(`/claim-requests${buildQs(params)}`)
}

/** GET /api/v1/admin/claim-requests/summary -- counters for the dashboard tile and the tabs */
export async function getClaimSummary(): Promise<SysAdminClaimSummary> {
  return apiFetch<SysAdminClaimSummary>('/claim-requests/summary')
}

/** GET /api/v1/admin/claim-requests/{id} */
export async function getClaimRequest(id: number | string): Promise<SysAdminClaimDetail> {
  return apiFetch<SysAdminClaimDetail>(`/claim-requests/${id}`)
}

/** GET /api/v1/admin/shop-claim-checks -- matching checks (default: pending) */
export async function getMatchingChecks(
  params: { status?: string; limit?: number; offset?: number } = {},
): Promise<{ items: SysAdminMatchingCheck[]; total: number }> {
  return apiFetch<{ items: SysAdminMatchingCheck[]; total: number }>(`/shop-claim-checks${buildQs(params)}`)
}

/** GET /api/v1/admin/shops/{id}/owner -- current owner account and active applications of a shop */
export async function getShopOwnerOverview(shopId: number | string): Promise<SysAdminShopOwnerOverview> {
  return apiFetch<SysAdminShopOwnerOverview>(`/shops/${shopId}/owner`)
}

// ─── Category review queue (B5982-001) ───────────────────────────────────────
// Decisions (accept / assign / reject) run in the browser through /api/admin/category-review/...

/** GET /api/v1/admin/category-review — borderline backfill categorisations, best proposals first. */
export async function getCategoryReviewQueue(
  params: { limit?: number; offset?: number } = {},
): Promise<PaginatedResponse<SysAdminCategoryReviewItem>> {
  return apiFetch<PaginatedResponse<SysAdminCategoryReviewItem>>(`/category-review${buildQs(params)}`)
}

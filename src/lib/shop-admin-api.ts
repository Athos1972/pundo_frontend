// ─── Shop-Owner Portal — Server-side API Client ───────────────────────────────
// IMPORTANT: This file is server-side only. It reads the auth cookie via next/headers.
// For client-side mutations, use /api/shop-admin/[...path] route handler instead.
// NEVER import this file from client components ('use client').

import { cookies } from 'next/headers'
import type {
  ShopOwner,
  AdminShop,
  OpeningHours,
  AdminOfferList,
  AdminOffer,
  AdminShopListingList,
  AdminShopListing,
  AdminItem,
  ItemSearchResult,
  ItemType,
  ApiKey,
  ImportStatus,
  PriceUnitOption,
  CatalogCaseListResponse,
  CatalogCaseSampleResponse,
  CatalogConsentStatus,
  ShopOwnerReviewPage,
  ShopOwnerReviewSummary,
  ShopReviewScope,
  ClaimShopInfo,
  OwnershipReviewSummary,
} from '@/types/shop-admin'

const BACKEND = process.env.BACKEND_URL ?? 'http://localhost:8000'
const BASE = `${BACKEND}/api/v1/shop-owner`

async function apiFetchAdmin<T>(
  path: string,
  lang: string,
  init?: RequestInit,
): Promise<T> {
  const store = await cookies()
  const token = store.get('shop_owner_token')?.value

  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Accept-Language': lang,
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

/**
 * True when the current portal session is a system admin acting as the owner
 * ("Manage shop operations"): the backend puts the admin id into the `imp` claim.
 * Read without verifying the signature: it only steers the UI (skip the owner's
 * status pages); the backend checks the token on every call.
 */
export async function isAdminImpersonation(): Promise<boolean> {
  const store = await cookies()
  const token = store.get('shop_owner_token')?.value
  const payloadPart = token?.split('.')[1]
  if (!payloadPart) return false
  try {
    const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8')) as { imp?: unknown }
    return payload.imp !== undefined && payload.imp !== null
  } catch {
    return false
  }
}

export async function getMe(lang: string): Promise<ShopOwner> {
  return apiFetchAdmin<ShopOwner>('/me', lang)
}

export async function getAdminShop(lang: string): Promise<AdminShop> {
  return apiFetchAdmin<AdminShop>('/shop', lang)
}

export async function getOpeningHours(lang: string): Promise<OpeningHours[]> {
  return apiFetchAdmin<OpeningHours[]>('/shop/hours', lang)
}

// ─── Items ───────────────────────────────────────────────────────────────────

/** Search items (for ItemPickerModal) — GET /api/v1/shop-owner/items */
export async function searchItems(
  params: { q?: string; ean?: string; limit?: number },
  lang: string,
): Promise<ItemSearchResult[]> {
  const qs = new URLSearchParams()
  if (params.q) qs.set('q', params.q)
  if (params.ean) qs.set('ean', params.ean)
  if (params.limit != null) qs.set('limit', String(params.limit))
  const q = qs.toString()
  return apiFetchAdmin<ItemSearchResult[]>(`/items${q ? `?${q}` : ''}`, lang)
}

/** Create a new item — POST /api/v1/shop-owner/items */
export async function createItem(
  data: { name: string; name_lang: string; item_type: ItemType; category_id: number; ean?: string; brand_id?: number; confirmed?: boolean },
  lang: string,
): Promise<AdminItem> {
  return apiFetchAdmin<AdminItem>('/items', lang, {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

// ─── ShopListings ─────────────────────────────────────────────────────────────

/** List shop listings for the authenticated shop — GET /api/v1/shop-owner/shop-listings */
export async function getAdminShopListings(
  params: { q?: string; limit?: number; offset?: number },
  lang: string,
): Promise<AdminShopListingList> {
  const qs = new URLSearchParams()
  if (params.q) qs.set('q', params.q)
  if (params.limit != null) qs.set('limit', String(params.limit))
  if (params.offset != null) qs.set('offset', String(params.offset))
  const q = qs.toString()
  return apiFetchAdmin<AdminShopListingList>(`/shop-listings${q ? `?${q}` : ''}`, lang)
}

/** Create a ShopListing after item selection — POST /api/v1/shop-owner/shop-listings */
export async function createShopListing(
  data: { item_id: number; sku?: string; shop_url?: string },
  lang: string,
): Promise<AdminShopListing> {
  return apiFetchAdmin<AdminShopListing>('/shop-listings', lang, {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export async function getAdminOffers(
  lang: string,
  params: { archived?: boolean; ownership_review?: boolean; limit?: number; offset?: number } = {},
): Promise<AdminOfferList> {
  const qs = new URLSearchParams()
  if (params.archived != null) qs.set('archived', String(params.archived))
  // F5970: only offers flagged after an owner change ("Zu prüfen")
  if (params.ownership_review != null) qs.set('ownership_review', String(params.ownership_review))
  qs.set('limit', String(params.limit ?? 500))
  if (params.offset != null) qs.set('offset', String(params.offset))
  const q = qs.toString()
  return apiFetchAdmin<AdminOfferList>(`/offers${q ? `?${q}` : ''}`, lang)
}

export async function getAdminOffer(id: number, lang: string): Promise<AdminOffer> {
  return apiFetchAdmin<AdminOffer>(`/offers/${id}`, lang)
}

/**
 * Publish an auto_seeded offer by sending a PATCH with `archived: false`.
 * The backend detects source='auto_seeded' + non-empty model_fields_set
 * and transitions source → 'shop_manual' in-place.
 * Server-side only. For client components use the /api/shop-admin/[...path] proxy.
 */
export async function publishOffer(id: number, lang: string): Promise<AdminOffer> {
  return apiFetchAdmin<AdminOffer>(`/offers/${id}`, lang, {
    method: 'PATCH',
    body: JSON.stringify({ archived: false }),
  })
}

export async function getApiKeys(lang: string): Promise<ApiKey[]> {
  return apiFetchAdmin<ApiKey[]>('/api-keys', lang)
}

export async function getImportStatus(lang: string): Promise<ImportStatus> {
  return apiFetchAdmin<ImportStatus>('/import/status', lang)
}

export async function getAdminPriceUnits(lang: string): Promise<PriceUnitOption[]> {
  const BACKEND = process.env.BACKEND_URL ?? 'http://localhost:8000'
  const res = await fetch(`${BACKEND}/api/v1/price-units`, {
    headers: { 'Accept-Language': lang },
    cache: 'no-store',
  })
  if (!res.ok) return []
  return res.json() as Promise<PriceUnitOption[]>
}

// ─── Website Status ───────────────────────────────────────────────────────────

export interface WebsiteStatusResponse {
  url: string
  last_status: number | null
  last_checked_at: string | null
  final_url: string | null
  consecutive_failures: number
}

/**
 * GET /api/v1/shop-owner/website-status
 * Returns null when the shop has no website, no check yet (404), or on any error.
 * The banner should never block the page from rendering.
 */
export async function getWebsiteStatus(): Promise<WebsiteStatusResponse | null> {
  const store = await cookies()
  const token = store.get('shop_owner_token')?.value

  try {
    const res = await fetch(`${BASE}/website-status`, {
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      cache: 'no-store',
    })

    if (res.status === 404) return null
    if (!res.ok) return null

    return res.json() as Promise<WebsiteStatusResponse>
  } catch {
    return null
  }
}

// Note: uploadShopLogo is intentionally NOT in this server-side file.
// Client-side logo uploads go directly through fetch('/api/shop-admin/shop/logo')
// in LogoUpload.tsx — same pattern as ImportPanel.tsx.
// The catch-all proxy at /api/shop-admin/[...path]/route.ts handles auth attachment.

// ─── Catalog Review (F5980) ────────────────────────────────────────────────────

/** GET /api/v1/shop-owner/catalog-cases — list catalog cases for the authenticated shop. */
export async function getCatalogCases(lang: string): Promise<CatalogCaseListResponse> {
  return apiFetchAdmin<CatalogCaseListResponse>('/catalog-cases', lang)
}

/** GET /api/v1/shop-owner/catalog-cases/{id}/sample?n=10 — random Vorher/Nachher sample. */
export async function getCatalogCaseSample(
  lang: string, caseId: number, n = 10,
): Promise<CatalogCaseSampleResponse> {
  return apiFetchAdmin<CatalogCaseSampleResponse>(
    `/catalog-cases/${caseId}/sample?n=${n}`, lang,
  )
}

/** GET /api/v1/shop-owner/catalog-consent — consent status of the catalogue onboarding (F5980 AC1). */
export async function getCatalogConsent(lang: string): Promise<CatalogConsentStatus> {
  return apiFetchAdmin<CatalogConsentStatus>('/catalog-consent', lang)
}

// Categories are shared data needed for admin product forms.
// Fetched via the public /categories endpoint (no auth required).
export async function getAdminCategories(lang: string): Promise<{ id: number; name: string }[]> {
  const BACKEND = process.env.BACKEND_URL ?? 'http://localhost:8000'
  const res = await fetch(`${BACKEND}/api/v1/categories?limit=200`, {
    headers: { 'Accept-Language': lang },
    cache: 'no-store',
  })
  if (!res.ok) return []
  const data = await res.json() as { items?: { id: number; name?: string | null }[] }
  return (data.items ?? []).map((c) => ({ id: c.id, name: c.name ?? '' }))
}

// ─── Reviews (F5930) ─────────────────────────────────────────────────────────

/** Reviews of the own shop / its products — GET /api/v1/shop-owner/reviews */
export async function getShopReviews(
  params: { scope?: ShopReviewScope; limit?: number; offset?: number },
  lang: string,
): Promise<ShopOwnerReviewPage> {
  const qs = new URLSearchParams()
  if (params.scope) qs.set('scope', params.scope)
  if (params.limit != null) qs.set('limit', String(params.limit))
  if (params.offset != null) qs.set('offset', String(params.offset))
  const s = qs.toString()
  return apiFetchAdmin<ShopOwnerReviewPage>(`/reviews${s ? `?${s}` : ''}`, lang)
}

/** Counters for nav badge, dashboard tile, empty state — GET /api/v1/shop-owner/reviews/summary */
export async function getShopReviewSummary(lang: string): Promise<ShopOwnerReviewSummary> {
  return apiFetchAdmin<ShopOwnerReviewSummary>('/reviews/summary', lang)
}

// ─── Shop claim (F5970) ───────────────────────────────────────────────────────

/**
 * Data of the claim page -- GET /api/v1/shop-owner/claim/shops/{slug}. Public: works without a session
 * (a logged-in visitor additionally gets `viewer`). Throws `API_ERROR:404` for an unknown / inactive shop.
 */
export async function getClaimShopInfo(slug: string, lang: string): Promise<ClaimShopInfo> {
  return apiFetchAdmin<ClaimShopInfo>(`/claim/shops/${encodeURIComponent(slug)}`, lang)
}

/** Number of offers waiting for the new owner's confirmation -- GET /api/v1/shop-owner/offers/ownership-review/summary */
export async function getOwnershipReviewSummary(lang: string): Promise<OwnershipReviewSummary> {
  return apiFetchAdmin<OwnershipReviewSummary>('/offers/ownership-review/summary', lang)
}

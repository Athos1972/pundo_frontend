export type PriceType = 'fixed' | 'on_request' | 'free' | 'variable'

export interface ProductImages {
  thumb:    string | null
  card:     string | null
  card_2x?: string | null  // F4500: 640px WebP für Retina; optional bis Backend-Backfill (null wenn nicht vorhanden)
  carousel: string | null
  detail:   string | null
  orig:     string | null
}

export interface BestOffer {
  price: string | null; currency: string; price_type: PriceType; price_note: string | null;
  shop_id: number; shop_slug: string | null; shop_name: string;
  dist_km: number | null; is_available: boolean; crawled_at: string | null;
  // Immer mit sanitizeExternalUrl() prüfen — Backend kann ungültige Werte liefern
  url: string | null;
  shop_location: { lat: number; lng: number } | null;
  shop_type: 'local' | 'online_only';
  delivery_available: boolean;
}
export interface ProductListItem {
  id: number; slug: string;
  /** Resolved product name — backend applies lang → en → first-available fallback. */
  name: string;
  brand: string | null;
  category_id: number | null; thumbnail_url: string | null; images: ProductImages | null; best_offer: BestOffer | null;
}
export interface ProductListResponse { total: number; items: ProductListItem[]; }

export interface PriceHistoryItem { shop_id: number; price: string; crawled_at: string | null; }
/** F5200: Preisstufe einer Staffel (Backend sortiert nach min_quantity ASC). */
export interface PublicPriceStep { min_quantity: number; max_quantity: number | null; price: string; currency: string }
/** F5200: Preisstaffel je Einheit; unit_label ist vom Backend lokalisiert (null = kein Suffix). */
export interface PublicPriceTier { unit: string; unit_label: string | null; steps: PublicPriceStep[] }
export interface OfferDetail {
  shop_id: number; shop_slug: string; shop_name: string; shop_address: string | null;
  shop_location: { lat: number; lng: number } | null;
  price: string | null; currency: string; price_type: PriceType; price_note: string | null;
  shop_phone: string | null;
  /** B4900-002: E.164 WhatsApp number of the shop (preferred contact channel in Cyprus). */
  shop_whatsapp_number?: string | null;
  is_available: boolean;
  // Immer mit sanitizeExternalUrl() prüfen — Backend kann ungültige Werte liefern
  /** B4900-003: null for shop-admin offers (never crawled) — backend `datetime | None`. */
  sku: string | null; url: string | null; crawled_at: string | null;
  shop_type: 'local' | 'online_only';
  delivery_available: boolean;
  standard_price?: string | null;
  standard_currency?: string | null;
  promo_price?: string | null;
  promo_currency?: string | null;
  promo_valid_until?: string | null;
  /** F5200: ISO-Datum, Beginn der Aktion. */
  promo_valid_from?: string | null;
  /** F5200: Standard-Staffeln (optional: aeltere API-Staende liefern sie nicht). */
  price_tiers?: PublicPriceTier[];
  /** F5200: nur bei aktiver Aktion befuellt. */
  promo_price_tiers?: PublicPriceTier[] | null;
}
export interface ProductDetailResponse {
  id: number; slug: string;
  names: Record<string, string>; descriptions: Record<string, string> | null;
  brand: { id: number; name: string | null } | null;
  category: { id: number; name: string | null } | null;
  thumbnail_url: string | null; images: ProductImages | null; attributes: Record<string, unknown> | null;
  offers: OfferDetail[];
  price_history: PriceHistoryItem[];
  review_stats?: { average_stars: number; total_count: number } | null;
}

/** B5950-001: Slot-Format in `ShopListItem.opening_hours` (Keys "0".."6" = Mo..So). Nur dokumentierend. */
export interface OpeningHoursInternalSlot {
  open?: string; close?: string; closed?: boolean;
  second_open?: string | null; second_close?: string | null;
}

export interface ShopListItem {
  id: number; slug: string; name: string | null; address_raw: string | null;
  location: { lat: number; lng: number } | null; dist_km: number | null;
  phone: string | null; whatsapp_number: string | null; whatsapp_url: string | null; website: string | null;
  opening_hours: Record<string, unknown> | null;
  status: string; product_count: number; last_scraped: string | null;
  // B6400-007: strukturierte Adressfelder für vollständiges PostalAddress-Schema (LocalBusiness).
  // Optional für Backward-Compat mit älteren API-Ständen / Test-Mocks.
  city?: string | null;
  postal_code?: string | null;
  country_code?: string | null;
  // Enriched fields (backend v2) — optional for backward compat with test mocks
  review_stats?: { average_stars: number; total_count: number } | null;
  shop_type?: ShopTypeRead | null;
  spoken_languages?: string[] | null;
  language_votes?: LanguageVoteAggregate[] | null;
  is_open_now?: boolean | null;
  has_parking?: boolean | null;
  has_own_delivery?: boolean | null;
  is_online_only?: boolean;
  /** B5910-014: no customer-facing storefront — backend withholds street, coordinates and distance. */
  address_hidden?: boolean;
  description?: string | null;
  // Self-service attributes (F5300 / F3800 Phase 1a) — optional, present once backend deploys
  service_radius_km?: number | null;
  delivers_island_wide?: boolean;
  /** Derived approved-flag only — never charity_status (AC-07: pending must not leak to consumer) */
  is_charity_supporter?: boolean;
  appointment_required?: boolean;
  payment_methods?: string[];
}
/** `total` = all matches without limit/offset; null with `open_now` (the backend cannot count that), absent on older backends. */
export interface ShopListResponse { items: ShopListItem[]; total?: number | null; }
export interface TopProduct { id: number; slug: string; name: string | null; price: string | null; currency: string; price_type: PriceType; }

export interface OpeningHoursPeriodTime { day: number; hour: number; minute: number; }
export interface OpeningHoursPeriod { open: OpeningHoursPeriodTime; close: OpeningHoursPeriodTime; }
export interface OpeningHoursSpecialDay {
  date: string;
  isOpen: boolean;
  openingHours?: { open: string; close: string };
}
export interface OpeningHoursRaw {
  periods?: OpeningHoursPeriod[];
  weekdayDescriptions?: string[];
  specialDays?: OpeningHoursSpecialDay[];
}

export interface ShopTypeRead {
  id: number
  canonical: string
  google_types: string[]
  translations: { de?: string | null; ru?: string | null; el?: string | null; ar?: string | null; he?: string | null }
}

export interface ShopDetailResponse extends ShopListItem {
  top_products: TopProduct[];
  opening_hours_raw?: OpeningHoursRaw | null;
  description?: string | null;
  // shop_type and spoken_languages are now part of ShopListItem (enriched fields)
  images?: Array<{ url: string }> | null;
  /** F5970 A8: an approved, non-system owner is attached (drives the claim call-to-action; never exposes who). */
  is_claimed?: boolean;
}

export interface ShopOffer {
  id: number
  // Item-Embed (vom Backend inline aufgelöst, lokalisiert per Accept-Language)
  item_name: string
  item_slug: string | null        // für /products/[slug]-Link
  item_photo_url: string | null   // Thumbnail-URL
  item_brand: string | null
  item_description: string | null

  // Standardpreis (immer vorhanden, außer price_type on_request/free)
  standard_price: string | null   // z.B. "12.5000" → via fmtPrice()
  standard_price_type: PriceType
  standard_currency: string

  // Aktionspreis (nur wenn heute innerhalb Aktionszeitraum)
  promo_price: string | null
  promo_price_type: PriceType | null
  promo_currency: string | null
  promo_valid_until: string | null  // ISO-8601, für Badge-Anzeige

  // F5200: Staffeln (optional — aeltere API-Staende liefern sie nicht)
  price_tiers?: PublicPriceTier[]
  promo_price_tiers?: PublicPriceTier[] | null
}

export interface CategoryItem {
  id: number; parent_id: number | null; taxonomy_type: string;
  external_id: string; level: string | null; name: string | null; child_count: number;
  product_count?: number;  // NEU — von /categories/{id}/related-with-products befüllt
}
export interface CategoryListResponse { items: CategoryItem[]; }

// ─── Shop Review Preview (for Reviews Popover) ───────────────────────────────

/** Visible reply of the shop to a review (F5930). `shop_name` is resolved by the backend. */
export interface ReviewOwnerReply {
  body: string
  created_at: string
  updated_at: string
  shop_name: string
}

export interface ShopReviewPreview {
  id: number
  user_display_name: string
  stars: 1 | 2 | 3 | 4 | 5
  comment: string | null
  created_at: string
  owner_reply?: ReviewOwnerReply | null
}

export interface ShopReviewsResponse {
  reviews: ShopReviewPreview[]
}

// ─── Reviews ──────────────────────────────────────────────────────────────────

export interface ReviewPhoto {
  id: number
  url: string
  thumbnail_url: string | null
  status: 'pending' | 'approved' | 'rejected'
  moderation_reason: string | null
  moderation_categories: string[] | null
}

export interface Review {
  id: number
  user_id: number
  user_display_name: string
  entity_type: 'product' | 'shop'
  entity_id: number
  stars: 1 | 2 | 3 | 4 | 5
  comment: string | null
  photos: ReviewPhoto[]
  is_visible: boolean
  created_at: string
  updated_at: string
  owner_reply?: ReviewOwnerReply | null
  progression_feedback?: ProgressionFeedback | null
}

/** Product or shop a review belongs to (name resolved by the backend via Accept-Language). */
export interface ReviewEntity {
  type: 'product' | 'shop'
  id: number
  slug: string
  name: string
}

/** Item of GET /customer/reviews/mine/all. `entity` is null when the product/shop was deleted. */
export interface MyReview extends Review {
  entity?: ReviewEntity | null
}

export interface MyReviewsPage {
  items: MyReview[]
  total: number
  limit: number
  offset: number
}

export interface ReviewStats {
  average_stars: number
  total_count: number
  distribution: Record<string, number>   // keys: "1".."5"
}

export interface PhotoStatusItem {
  photo_id: number
  status: 'pending' | 'approved' | 'rejected'
  moderation_reason: string | null
  moderation_categories: string[] | null
}

export interface CreateReviewRequest {
  entity_type: 'product' | 'shop'
  entity_id: number
  stars: number
  comment?: string
}

export interface UpdateReviewRequest {
  stars?: number
  comment?: string
}

// ─── Spotted-In ───────────────────────────────────────────────────────────────

export interface SpottedCreateResponse {
  spotted_id: number
  status: 'pending'
  message: string
}

export interface SpottedUpload {
  spotted_id: number
  status: 'pending' | 'successful' | 'rejected'
  created_at: string
  shop?: {
    shop_id: number
    shop_name: string
  }
  product?: {
    product_id: number
    product_name: string
  }
  detected_price?: number | null
  detected_currency?: string | null
  error_reason?: string | null
}

export interface SpottedListResponse {
  spotted: SpottedUpload[]
  total: number
}

// ─── Community Votes (F3500 + F3400) ─────────────────────────────────────────

export type AttributeType =
  | 'language_en' | 'language_de' | 'language_el'
  | 'language_ru' | 'language_ar' | 'language_he'
  | 'parking' | 'price_level' | 'delivery'
  | 'click_collect' | 'reservation_required' | 'terrace'
  | 'charity'

/** Vote summary in shop lists/details: the backend sends it without the viewer's own vote (`my_value` only exists on the votes endpoint). */
export type LanguageVoteAggregate = Omit<VoteAggregateItem, 'my_value'> & { my_value?: number | null }

export interface VoteAggregateItem {
  attribute_type: AttributeType
  weighted_avg: number
  vote_count: number
  my_value: number | null
}

export interface ShopVotesResponse {
  shop_id: number
  aggregates: VoteAggregateItem[]
}

export interface VoteUpsertResponse {
  vote_id: number
  shop_id: number
  attribute_type: string
  value: number
  is_new: boolean
  credits_awarded: number
  new_credit_total: number
  progression_feedback?: ProgressionFeedback | null
}

// ─── Progression K4a ─────────────────────────────────────────────────────────

export type ProgressionBrand = 'pundo' | 'naidivse'
export type ProgressionFeedbackState = 'awarded' | 'not_awarded' | 'unavailable'

export interface ProgressionNextLevel {
  level: number
  threshold_xp: number
  remaining_xp: number
}

export interface ProgressionStanding {
  xp: number
  level: number
  next_level: ProgressionNextLevel | null
}

export interface ProgressionWallet { credits: number }

export interface ProgressionAccountAllowance {
  kind: 'homesick' | 'homesick_daily' | 'product_mail' | 'mcp'
  period: 'utc_day' | 'utc_month'
  remaining: number
  limit: number
  reset_at: string
}

export interface ProgressionBadge {
  badge_code: string
  tier: string
  state: 'earned'
  awarded_at: string
}

export interface ProgressionBadgeGoal {
  badge_code: string
  next_tier: string
  current: number
  target: number
  remaining: number
}

export interface ProgressionHistoryItem {
  display_kind: string
  brand: ProgressionBrand
  xp_delta: number
  credit_delta: number
  occurred_at: string
  is_reversal: boolean
}

export interface ProgressionAccountResponse {
  standing: ProgressionStanding
  wallet: ProgressionWallet
  allowances: ProgressionAccountAllowance[]
  badges: ProgressionBadge[]
  badge_goals: ProgressionBadgeGoal[]
  history: { items: ProgressionHistoryItem[]; next_cursor: string | null }
}

export interface ProgressionFeedback {
  state: ProgressionFeedbackState
  reason: string | null
  event: { display_kind: string; xp_delta: number; credit_delta: number } | null
  standing: ProgressionStanding | null
  wallet: ProgressionWallet | null
  achievements: {
    level_up: { from_level: number; to_level: number } | null
    badges: ProgressionBadge[]
  } | null
}

// ─── Trust Profile (F3200) ────────────────────────────────────────────────────

export interface BadgeOut {
  badge_type: string
  awarded_at: string
}

export interface TrustProfileResponse {
  user_id: number
  trust_level: number
  credits: number
  badges: BadgeOut[]
}

// ─── Favorites & Alerts ───────────────────────────────────────────────────────

export type AlertInterval = 'sofort' | 'täglich' | 'wöchentlich' | 'nie'

export interface FavoriteListItem {
  id: number
  product_id: number
  product_slug: string
  product_name: string
  brand: string | null
  image_url: string | null
  best_offer_price: string | number | null
  best_offer_currency: string
  best_offer_shop: string | null
  best_offer_dist_km: number | null
  alert_interval: AlertInterval | null
}

export interface FavoriteListResponse {
  items: FavoriteListItem[]
  total: number
  page: number
  limit: number
}

export interface FavoriteStatusResponse {
  is_favorite: boolean
  favorite_id: number | null
  alert_interval: AlertInterval | null
}

export interface NotificationSettings {
  default_alert_interval: AlertInterval
}

export interface SimilaritySearchQuota {
  used_today: number
  limit_daily: number
  used_week: number
  limit_weekly: number
  used_month: number
  limit_monthly: number
}

// ─── Progression admission / wallet preview (F3900 K3) ──────────────────────

export type ProgressionAction = 'homesick' | 'product_mail'

export interface ProgressionAllowance {
  kind: string
  period: string
  used: number
  free_limit: number
  unit_price: number
}

export type ProgressionCharge =
  | { kind: 'free'; credits: 0 }
  | { kind: 'credits'; credits: number }

/** Read-only price preview. It never reserves credits; the final request remains authoritative. */
export interface ProgressionPreflightResponse {
  allowed: true
  charge: ProgressionCharge
  wallet_credits: number
  allowance: ProgressionAllowance
  message_code: string
}

export type ProgressionAdmissionError =
  | { kind: 'wallet_insufficient'; status: 402; required_credits: number; wallet_credits: number; earn_credits_hint: string }
  | { kind: 'admission_limit'; status: 429; limit_kind: string; reset_at: string; retry_after: number; retry_after_header: number | null }
  | { kind: 'conflict'; status: 409 }
  | { kind: 'auth'; status: 401 | 403 }
  | { kind: 'not_found'; status: 404 }
  | { kind: 'validation'; status: 422; detail: string | null }
  | { kind: 'server'; status: number }
  | { kind: 'network'; status: 0 }
  | { kind: 'contract_invalid'; status: number }
  | { kind: 'generic'; status: number }

// ─── Unified Search (F5910 Service-Discovery-Bridge) ─────────────────────────

export interface SearchProductItem extends ProductListItem {
  result_type: 'product'
  score: number
}

export interface SearchServiceItem {
  result_type: 'service'
  category_id: number
  category_slug: string | null
  name: string
  provider_count: number
  matched_via: 'specialty' | 'domain' | 'synonym' | 'category'
  score: number
}

export type SearchResultItem = SearchProductItem | SearchServiceItem

export interface SearchResponse {
  total: number
  items: SearchResultItem[]
}

export function isServiceResult(i: SearchResultItem): i is SearchServiceItem {
  return i.result_type === 'service'
}

export function isProductResult(i: SearchResultItem): i is SearchProductItem {
  return i.result_type === 'product'
}

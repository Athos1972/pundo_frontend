// =============================================================================
// Vanity-URLs für Offline-Kampagnen (Radio, Print), z. B. pundo.cy/rockfm
//
// Ein Aufruf von /<kürzel> (auch mit Schrägstrich am Ende, Groß-/Kleinschreibung
// egal) leitet temporär (307) auf /{lang}<ziel>?utm_… weiter. Der Proxy zählt den
// Aufruf zusätzlich serverseitig als Plausible-Pageview auf /<kürzel>, damit
// Adblocker die Zahlen nicht verfälschen (Plausible speichert keine IP, nur
// einen täglich wechselnden Hash).
//
// Neuer Sender = eine Zeile in VANITY_CAMPAIGNS. Das Kürzel darf keine Sprache
// (en, de, …) und keinen bestehenden Pfad überdecken; der Test in
// src/tests/vanity-campaigns.test.ts prüft das.
// =============================================================================

import type { Lang } from '@/lib/lang'

export interface VanityCampaign {
  /** Zielpfad ohne Sprachpräfix, z. B. '/for-shops' */
  target: string
  utmSource: string
  utmMedium: string
  utmCampaign: string
}

export const VANITY_CAMPAIGNS: Readonly<Record<string, VanityCampaign>> = {
  rockfm: { target: '/for-shops', utmSource: 'rockfm', utmMedium: 'radio', utmCampaign: 'rockfm-2027' },
  // Facebook-Gruppen (Posts in lokalen Zypern-Gruppen)
  fbg: { target: '/for-shops', utmSource: 'fbg', utmMedium: 'social', utmCampaign: 'fbg-2027' },
}

/** Liefert das Kürzel (klein geschrieben), wenn der Pfad eine Vanity-URL ist. */
export function matchVanityCampaign(pathname: string): string | null {
  const m = /^\/([A-Za-z0-9-]{1,40})\/?$/.exec(pathname)
  if (!m) return null
  const slug = m[1].toLowerCase()
  return Object.prototype.hasOwnProperty.call(VANITY_CAMPAIGNS, slug) ? slug : null
}

function utmQuery(c: VanityCampaign): string {
  return new URLSearchParams({
    utm_source: c.utmSource,
    utm_medium: c.utmMedium,
    utm_campaign: c.utmCampaign,
  }).toString()
}

/** Relatives Weiterleitungsziel inkl. Sprache und UTM-Parametern. */
export function vanityRedirectPath(slug: string, lang: Lang): string {
  const c = VANITY_CAMPAIGNS[slug]
  return `/${lang}${c.target}?${utmQuery(c)}`
}

/**
 * Baut den serverseitigen Plausible-Pageview für einen Vanity-Aufruf.
 * Gibt null zurück, wenn nicht gezählt werden soll: kein Plausible für die Brand
 * oder der Request kommt nicht über die Live-Domain (localhost, Slots, Tests),
 * damit lokale Läufe keine Prod-Statistik füllen.
 */
export function buildVanityPageviewRequest(opts: {
  slug: string
  host: string
  plausibleHost?: string
  plausibleDomain?: string
  userAgent?: string | null
  clientIp?: string
}): { url: string; init: RequestInit } | null {
  const { slug, plausibleHost, plausibleDomain } = opts
  if (!plausibleHost || !plausibleDomain) return null
  const hostname = opts.host.split(':')[0].toLowerCase()
  if (hostname !== plausibleDomain && !hostname.endsWith(`.${plausibleDomain}`)) return null
  const c = VANITY_CAMPAIGNS[slug]
  if (!c) return null

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': opts.userAgent ?? '',
  }
  // Plausible bildet daraus nur den täglich gesalzenen Besucher-Hash; X-Plausible-IP,
  // weil plausible.pundo.cy hinter Cloudflare liegt (sonst zählt die Server-IP).
  if (opts.clientIp) {
    headers['X-Plausible-IP'] = opts.clientIp
    headers['X-Forwarded-For'] = opts.clientIp
  }
  return {
    url: `${plausibleHost}/api/event`,
    init: {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: 'pageview',
        domain: plausibleDomain,
        url: `https://${plausibleDomain}/${slug}?${utmQuery(c)}`,
      }),
    },
  }
}

import { describe, it, expect, vi, afterEach } from 'vitest'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { NextRequest, type NextFetchEvent } from 'next/server'
import { proxy } from '@/proxy'
import { LANGS } from '@/lib/lang'
import { VANITY_CAMPAIGNS, buildVanityPageviewRequest, matchVanityCampaign } from '@/lib/vanity-campaigns'

// Vanity-URLs für die Radio-Kampagne (pundo.cy/rockfm → /{lang}/for-shops?utm_…)

function req(path: string, init: { host?: string; headers?: Record<string, string>; cookies?: Record<string, string> } = {}) {
  const headers = new Headers(init.headers)
  if (init.host) headers.set('host', init.host)
  if (init.cookies) headers.set('cookie', Object.entries(init.cookies).map(([k, v]) => `${k}=${v}`).join('; '))
  return new NextRequest(`http://localhost:3500${path}`, { headers })
}

function fakeEvent() {
  const promises: Promise<unknown>[] = []
  return { event: { waitUntil: (p: Promise<unknown>) => promises.push(p) } as unknown as NextFetchEvent, promises }
}

const target = (r: Response) => new URL(r.headers.get('location') ?? '', 'http://localhost:3500')

afterEach(() => vi.unstubAllGlobals())

describe('matchVanityCampaign', () => {
  it.each(['/rockfm', '/rockfm/', '/RockFM', '/ROCKFM/'])('erkennt %s', (p) => {
    expect(matchVanityCampaign(p)).toBe('rockfm')
  })

  it.each(['/', '/rockfm/x', '/en/rockfm', '/rockfmx', '/for-shops', '/rockfm.html', '//rockfm'])('ignoriert %s', (p) => {
    expect(matchVanityCampaign(p)).toBeNull()
  })

  it('kein Kürzel überdeckt eine Sprache oder eine bestehende Route', () => {
    const appDir = join(process.cwd(), 'src/app')
    const routeNames = new Set<string>([
      ...readdirSync(join(appDir, '(customer)/[lang]')),
      ...readdirSync(appDir),
      ...readdirSync(join(appDir, '(customer)')),
    ].map((n) => n.toLowerCase()))
    for (const slug of Object.keys(VANITY_CAMPAIGNS)) {
      expect(slug).toBe(slug.toLowerCase())
      expect(LANGS as readonly string[]).not.toContain(slug)
      expect(routeNames.has(slug)).toBe(false)
    }
  })
})

describe('proxy — Vanity-Redirect /fbg (Facebook-Gruppen)', () => {
  it('leitet /fbg mit UTM der Facebook-Gruppen auf for-shops', () => {
    expect(matchVanityCampaign('/FBG/')).toBe('fbg')
    const u = target(proxy(req('/fbg', { headers: { 'accept-language': 'el' } })))
    expect(u.pathname).toBe('/el/for-shops')
    expect(u.searchParams.get('utm_source')).toBe('fbg')
    expect(u.searchParams.get('utm_medium')).toBe('social')
    expect(u.searchParams.get('utm_campaign')).toBe('fbg-2027')
  })
})

describe('proxy — Vanity-Redirect /rockfm', () => {
  it('leitet temporär (307) mit UTM auf die Shop-Landingpage in der Accept-Language-Sprache', () => {
    const r = proxy(req('/rockfm', { headers: { 'accept-language': 'de-DE,de;q=0.9,en;q=0.8' } }))
    expect(r.status).toBe(307)
    const u = target(r)
    expect(u.pathname).toBe('/de/for-shops')
    expect(u.searchParams.get('utm_source')).toBe('rockfm')
    expect(u.searchParams.get('utm_medium')).toBe('radio')
    expect(u.searchParams.get('utm_campaign')).toBe('rockfm-2027')
    expect(r.headers.get('cache-control')).toBe('no-store')
    expect(r.headers.get('vary')).toBe('Accept-Language, Cookie')
  })

  it('Cookie app_lang hat Vorrang, Fallback ist en', () => {
    expect(target(proxy(req('/RockFM/', { cookies: { app_lang: 'el' }, headers: { 'accept-language': 'de' } }))).pathname).toBe('/el/for-shops')
    expect(target(proxy(req('/rockfm', { headers: { 'accept-language': 'fr' } }))).pathname).toBe('/en/for-shops')
  })

  it('verwirft eine mitgeschickte Query (z. B. fbclid)', () => {
    const u = target(proxy(req('/rockfm?fbclid=abc')))
    expect(u.searchParams.get('fbclid')).toBeNull()
    expect(u.searchParams.get('utm_source')).toBe('rockfm')
  })

  it('zählt lokal nicht in Plausible (kein Prod-Host)', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const { event, promises } = fakeEvent()
    proxy(req('/rockfm'), event)
    expect(promises).toHaveLength(0)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('zählt auf pundo.cy serverseitig als Plausible-Pageview mit der validierten Client-IP', async () => {
    const fetchMock = vi.fn(async () => new Response('ok', { status: 202 }))
    vi.stubGlobal('fetch', fetchMock)
    const { event, promises } = fakeEvent()
    const r = proxy(req('/rockfm', {
      host: 'pundo.cy',
      headers: { 'user-agent': 'UA-Test', 'x-forwarded-for': '198.51.100.1, 203.0.113.7', 'cf-connecting-ip': '198.51.100.2' },
    }), event)
    expect(r.status).toBe(307)
    expect(promises).toHaveLength(1)
    await Promise.all(promises)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://plausible.pundo.cy/api/event')
    const h = init.headers as Record<string, string>
    expect(h['X-Plausible-IP']).toBe('203.0.113.7')
    expect(h['User-Agent']).toBe('UA-Test')
    expect(JSON.parse(init.body as string)).toEqual({
      name: 'pageview',
      domain: 'pundo.cy',
      url: 'https://pundo.cy/rockfm?utm_source=rockfm&utm_medium=radio&utm_campaign=rockfm-2027',
    })
  })

  it('ein Plausible-Fehler bricht die Weiterleitung nicht', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('down') }))
    const { event, promises } = fakeEvent()
    const r = proxy(req('/rockfm', { host: 'pundo.cy' }), event)
    expect(r.status).toBe(307)
    await expect(Promise.all(promises)).resolves.toBeDefined()
  })

  it('andere Pfade ohne Sprache laufen weiter über das normale i18n-Routing', () => {
    expect(target(proxy(req('/for-shops'))).pathname).toBe('/en/for-shops')
  })
})

describe('buildVanityPageviewRequest', () => {
  const base = { slug: 'rockfm', plausibleHost: 'https://plausible.pundo.cy', plausibleDomain: 'pundo.cy' }
  it('akzeptiert www-Subdomain, lehnt fremde Hosts ab', () => {
    expect(buildVanityPageviewRequest({ ...base, host: 'www.pundo.cy' })).not.toBeNull()
    expect(buildVanityPageviewRequest({ ...base, host: 'localhost:3511' })).toBeNull()
    expect(buildVanityPageviewRequest({ ...base, host: 'evilpundo.cy' })).toBeNull()
  })
  it('ohne Client-IP kein IP-Header', () => {
    const r = buildVanityPageviewRequest({ ...base, host: 'pundo.cy' })
    expect(r?.init.headers).not.toHaveProperty('X-Plausible-IP')
  })
})

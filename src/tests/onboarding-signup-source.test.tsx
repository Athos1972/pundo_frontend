/**
 * Kampagnen-Zuordnung bis zur Registrierung (pundo.cy/rockfm, Stufe 2):
 * for-shops?utm_source=rockfm → Registrieren-Knopf → /shop-admin/onboarding?src=rockfm
 * → Entwurf (überlebt den Google-OAuth-Umweg) → signup_source im Onboarding-Request.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react'
import { normalizeSignupSource, registerHref } from '@/lib/onboarding/signupSource'

const nav = vi.hoisted(() => ({ push: vi.fn(), params: new URLSearchParams() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn() }),
  useSearchParams: () => nav.params,
}))

const api = vi.hoisted(() => ({ submitOnboarding: vi.fn() }))
vi.mock('@/lib/onboarding/onboardingApi', () => ({
  submitOnboarding: api.submitOnboarding,
  uploadOnboardingPhoto: vi.fn(),
  startGoogleOAuth: vi.fn(),
  matchExistingShops: vi.fn().mockResolvedValue([]),
}))

const drafts = vi.hoisted(() => ({ loadDraft: vi.fn(() => null as unknown), saveDraft: vi.fn() }))
vi.mock('@/lib/onboarding/draftStorage', () => ({
  loadDraft: drafts.loadDraft,
  saveDraft: drafts.saveDraft,
  clearDraft: vi.fn(),
  draftAgeMs: vi.fn(() => null),
}))
vi.mock('@/lib/onboarding/domains', () => ({
  OTHER_DOMAIN_SLUG: 'other',
  getDomains: vi.fn().mockResolvedValue([]),
  clearDomainsCache: vi.fn(),
}))
vi.mock('@/components/shop-admin/onboarding/OnboardingMapInner', () => ({
  OnboardingMapInner: () => <div />,
}))

beforeEach(() => {
  vi.clearAllMocks()
  nav.params = new URLSearchParams()
  drafts.loadDraft.mockReturnValue(null)
})
afterEach(() => window.history.replaceState(null, '', '/'))

describe('normalizeSignupSource / registerHref', () => {
  it('normalisiert und verwirft Ungültiges', () => {
    expect(normalizeSignupSource(' RockFM ')).toBe('rockfm')
    expect(normalizeSignupSource('rock fm')).toBeUndefined()
    expect(normalizeSignupSource('<x>')).toBeUndefined()
    expect(normalizeSignupSource('a'.repeat(33))).toBeUndefined()
    expect(normalizeSignupSource(null)).toBeUndefined()
  })
  it('mit Quelle direkt ins Onboarding, sonst wie bisher /shop-admin/register', () => {
    expect(registerHref('rockfm')).toBe('/shop-admin/onboarding?src=rockfm')
    expect(registerHref(null)).toBe('/shop-admin/register')
    expect(registerHref('<x>')).toBe('/shop-admin/register')
  })
})

describe('RegisterCtaLink (for-shops)', () => {
  it('gibt utm_source beim Klick ins Onboarding weiter', async () => {
    const { RegisterCtaLink } = await import('@/app/(customer)/[lang]/for-shops/RegisterCtaLink')
    window.history.replaceState(null, '', '/de/for-shops?utm_source=rockfm&utm_medium=radio')
    render(<RegisterCtaLink className="x">Jetzt registrieren</RegisterCtaLink>)
    const link = screen.getByRole('link', { name: 'Jetzt registrieren' })
    expect(link.getAttribute('href')).toBe('/shop-admin/register')
    fireEvent.click(link)
    expect(nav.push).toHaveBeenCalledWith('/shop-admin/onboarding?src=rockfm')
  })
  it('ohne Kampagne normaler Link', async () => {
    const { RegisterCtaLink } = await import('@/app/(customer)/[lang]/for-shops/RegisterCtaLink')
    window.history.replaceState(null, '', '/de/for-shops')
    render(<RegisterCtaLink className="x">Los</RegisterCtaLink>)
    fireEvent.click(screen.getByRole('link', { name: 'Los' }))
    expect(nav.push).not.toHaveBeenCalled()
  })
})

describe('OnboardingWizard übernimmt ?src', () => {
  it('speichert die Quelle mit dem Entwurf', async () => {
    nav.params = new URLSearchParams('src=RockFM')
    const { OnboardingWizard } = await import('@/components/shop-admin/onboarding/OnboardingWizard')
    vi.useFakeTimers()
    render(<OnboardingWizard lang="de" />)
    fireEvent.click(screen.getByText('Handwerker'))
    await act(async () => { vi.advanceTimersByTime(200) })
    vi.useRealTimers()
    expect(drafts.saveDraft).toHaveBeenCalled()
    expect(drafts.saveDraft.mock.calls.at(-1)?.[0]).toMatchObject({ signupSource: 'rockfm', providerType: 'handwerker' })
  })

  it('sendet die Quelle nach dem Google-OAuth-Umweg aus dem Entwurf', async () => {
    nav.params = new URLSearchParams('resume=oauth')
    drafts.loadDraft.mockReturnValue({
      version: 2, expiresAt: Date.now() + 1000, providerType: 'handwerker', domainSlugs: [], specialtySlugs: [],
      location: { lat: 1, lng: 2, address: 'x', isB2cStorefront: true }, contact: { phone: '+357' }, shopName: 'S',
      signupSource: 'rockfm',
    })
    api.submitOnboarding.mockResolvedValue({ shop_id: 1, user_id: 1, status: 'pending' })
    const { OnboardingWizard } = await import('@/components/shop-admin/onboarding/OnboardingWizard')
    render(<OnboardingWizard lang="de" />)
    await waitFor(() => expect(api.submitOnboarding).toHaveBeenCalled())
    expect(api.submitOnboarding.mock.calls[0][0]).toMatchObject({ signupSource: 'rockfm', credentials: { type: 'google' } })
  })
})

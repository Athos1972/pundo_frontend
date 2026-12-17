'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import dynamic from 'next/dynamic'
import { tAdmin } from '@/lib/shop-admin-translations'
import { isRTL } from '@/lib/lang'
import type { Lang } from '@/lib/lang'
import {
  loadDraft, saveDraft, clearDraft, draftAgeMs,
} from '@/lib/onboarding/draftStorage'
import { matchExistingShops, submitOnboarding, uploadOnboardingPhoto } from '@/lib/onboarding/onboardingApi'
import { trackCompleteRegistrationOnce } from '@/lib/meta-pixel'
import { normalizeSignupSource, SIGNUP_SOURCE_PARAM } from '@/lib/onboarding/signupSource'
import { tShopAdminClaim } from '@/lib/i18n/shop-admin-claim'
import type {
  ClaimCandidate, OnboardingProviderType, OnboardingContact, OnboardingLocation, OnboardingDraft,
} from '@/types/shop-admin'

import { OnboardingProgress } from './OnboardingProgress'
import { OnboardingDraftBanner } from './OnboardingDraftBanner'
import { OnboardingExistingShopHint } from './OnboardingExistingShopHint'
import { StepProviderType } from './StepProviderType'
import { StepDomains } from './StepDomains'
// B5910-001: StepLocation pulls Leaflet (module-level window.requestAnimationFrame) → must not be SSR'd
const StepLocation = dynamic(() => import('./StepLocation').then(m => ({ default: m.StepLocation })), { ssr: false })
import { StepContact } from './StepContact'
import { StepPhoto } from './StepPhoto'
import { StepCredentials } from './StepCredentials'

const TOTAL_STEPS = 6

const EMPTY_DRAFT: Omit<OnboardingDraft, 'version' | 'expiresAt'> = {
  providerType: null,
  domainSlugs: [],
  specialtySlugs: [],
  location: null,
  contact: {},
  shopName: '',
  catalogConsent: false,
}

interface OnboardingWizardProps {
  lang: string
}

export function OnboardingWizard({ lang }: OnboardingWizardProps) {
  const tr = tAdmin(lang)
  const rtl = isRTL(lang as Lang)
  const router = useRouter()
  const searchParams = useSearchParams()
  const resumeOAuth = searchParams.get('resume') === 'oauth'
  // Kampagnen-Zuordnung (pundo.cy/rockfm → for-shops → ?src=rockfm); wird mit dem Entwurf gespeichert
  const signupSourceParam = normalizeSignupSource(searchParams.get(SIGNUP_SOURCE_PARAM))

  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState<Omit<OnboardingDraft, 'version' | 'expiresAt'>>(EMPTY_DRAFT)
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [captchaResetKey, setCaptchaResetKey] = useState(0)
  // SSR-safe: start hidden, reveal on client after localStorage read (avoids hydration mismatch)
  const [showDraftBanner, setShowDraftBanner] = useState(false)
  const [draftAge, setDraftAge] = useState(0)
  const [emailTakenError, setEmailTakenError] = useState(false)
  const [passwordRejected, setPasswordRejected] = useState(false)
  const [emailRejected, setEmailRejected] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [websiteError, setWebsiteError] = useState<string | null>(null)
  const [consentError, setConsentError] = useState<string | null>(null)
  // F5970: existing shops that may be the user's; the wizard waits for the decision (nextStep = where it goes on)
  const [existingHint, setExistingHint] = useState<{ candidates: ClaimCandidate[]; nextStep: number } | null>(null)
  const [dismissedSlugs, setDismissedSlugs] = useState<string[]>([])
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    if (resumeOAuth) return
    if (loadDraft() !== null) {
      // startTransition avoids "direct setState in effect" — intent preserved:
      // state updates only after hydration, no hydration mismatch
      startTransition(() => {
        setShowDraftBanner(true)
        setDraftAge(draftAgeMs() ?? 0)
      })
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // OAuth auto-submit: triggered when callback redirects back with ?resume=oauth
  useEffect(() => {
    if (!resumeOAuth) return
    const saved = loadDraft()
    if (!saved?.providerType || !saved?.location) return
    startTransition(async () => {
      try {
        const resumed = await submitOnboarding({
          providerType: saved.providerType!,
          domainSlugs: saved.domainSlugs,
          specialtySlugs: saved.specialtySlugs,
          otherOfferText: saved.otherOfferText,
          location: saved.location!,
          contact: saved.contact,
          shopName: saved.shopName ?? '',
          credentials: { type: 'google' },
          catalogConsent: saved.catalogConsent === true,
          catalogConsentLang: lang,
          lang,
          signupSource: saved.signupSource,
        })
        clearDraft()
        trackCompleteRegistrationOnce(resumed.shop_id)
        router.push('/shop-admin/register/check-email')
      } catch {
        setSubmitError(tr.onboarding_error_oauth_failed)
      }
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function handleResumeDraft() {
    const saved = loadDraft()
    if (!saved) return
    setDraft({
      providerType: saved.providerType,
      domainSlugs: saved.domainSlugs,
      specialtySlugs: saved.specialtySlugs,
      otherOfferText: saved.otherOfferText,
      location: saved.location,
      contact: saved.contact,
      shopName: saved.shopName ?? '',
      catalogConsent: saved.catalogConsent === true,
      signupSource: saved.signupSource ?? signupSourceParam,
    })
    setShowDraftBanner(false)
    // Resume at the furthest completed step
    if (saved.contact && Object.keys(saved.contact).length > 0) setStep(4)
    else if (saved.location) setStep(3)
    else if (saved.domainSlugs.length > 0) setStep(2)
    else if (saved.providerType) setStep(1)
  }

  function handleDiscardDraft() {
    clearDraft()
    setShowDraftBanner(false)
  }

  function persistDraft(updates: Partial<typeof draft>) {
    const next = { ...draft, ...updates }
    if (!next.signupSource && signupSourceParam) next.signupSource = signupSourceParam
    setDraft(next)
    saveDraft(next)
    return next
  }

  // Step handlers
  function handleStep1Next(providerType: OnboardingProviderType) {
    persistDraft({ providerType })
    setStep(1)
  }

  function handleStep2Next(domainSlugs: string[], specialtySlugs: string[], otherOfferText?: string) {
    persistDraft({ domainSlugs, specialtySlugs, otherOfferText })
    setStep(2)
  }

  function handleStep3Next(location: OnboardingLocation) {
    persistDraft({ location })
    setStep(3)
  }

  /**
   * F5970 (AR5): before the wizard goes on, ask whether the shop already exists. A hint is only shown for shops the
   * user has not already declined; a failed lookup never blocks (matchExistingShops does not throw).
   */
  async function continueOrAskExisting(
    params: { website?: string; name?: string; lat?: number; lng?: number },
    nextStep: number,
  ) {
    const found = (await matchExistingShops(params, lang)).filter((c) => !dismissedSlugs.includes(c.slug))
    if (found.length > 0) setExistingHint({ candidates: found, nextStep })
    else setStep(nextStep)
  }

  function handleClaimExisting(slug: string) {
    // the draft is already saved (persistDraft ran before the lookup): it survives the detour
    router.push(`/shop-admin/claim?shop=${encodeURIComponent(slug)}&from=onboarding`)
  }

  function handleOtherShop() {
    if (!existingHint) return
    setDismissedSlugs((d) => [...d, ...existingHint.candidates.map((c) => c.slug)])
    setStep(existingHint.nextStep)
    setExistingHint(null)
  }

  function handleStep4Next(contact: OnboardingContact, catalogConsent: boolean) {
    setWebsiteError(null)
    setConsentError(null)
    persistDraft({ contact, catalogConsent })
    if (contact.website) void continueOrAskExisting({ website: contact.website }, 4)
    else setStep(4)
  }

  function handleStep5Next(file: File | null, shopName: string) {
    persistDraft({ shopName })
    setPhotoFile(file)
    const loc = draft.location
    if (loc && shopName.trim()) void continueOrAskExisting({ name: shopName, lat: loc.lat, lng: loc.lng }, 5)
    else setStep(5)
  }

  function handleFinalSubmit(email: string, password: string, turnstileToken: string) {
    setEmailTakenError(false)
    setPasswordRejected(false)
    setEmailRejected(false)
    setSubmitError(null)
    if (!draft.providerType || !draft.location) return

    startTransition(async () => {
      try {
        const result = await submitOnboarding({
          providerType: draft.providerType!,
          domainSlugs: draft.domainSlugs,
          specialtySlugs: draft.specialtySlugs,
          otherOfferText: draft.otherOfferText,
          location: draft.location!,
          contact: draft.contact,
          shopName: draft.shopName,
          credentials: { email, password },
          turnstileToken,
          catalogConsent: draft.catalogConsent === true,
          catalogConsentLang: lang,
          lang,
          signupSource: draft.signupSource ?? signupSourceParam,
        })
        if (photoFile) {
          try { await uploadOnboardingPhoto(photoFile) } catch { /* non-fatal */ }
        }
        clearDraft()
        // Pass shop_id so portal can use it
        trackCompleteRegistrationOnce(result.shop_id)
        router.push('/shop-admin/register/check-email')
      } catch (err) {
        const code = (err as { code?: string }).code
        if (code === 'EMAIL_TAKEN') {
          setEmailTakenError(true)
        } else if (code === 'SHOP_NAME_INVALID') {
          // Backend rejected shop_name — jump back to step 4 (photo+name step)
          setStep(4)
          setSubmitError(tr.onboarding_step5_name_required_error)
        } else if (code === 'INVALID_URL') {
          // Backend rejected the website URL — back to the contact step with a field message
          setStep(3)
          setWebsiteError(tr.error_invalid_url)
        } else if (code === 'CATALOG_CONSENT_INVALID') {
          // Consent text version outdated: back to the contact step, consent must be given again
          persistDraft({ catalogConsent: false })
          setStep(3)
          setConsentError(tr.catalog_consent_version_error)
        } else if (code === 'CAPTCHA_FAILED') {
          setSubmitError(tr.onboarding_error_captcha)
        } else if (code === 'PASSWORD_INVALID') {
          setPasswordRejected(true)
        } else if (code === 'EMAIL_INVALID') {
          setEmailRejected(true)
        } else if (code === 'RATE_LIMITED') {
          setSubmitError(tr.onboarding_error_rate_limited)
        } else {
          setSubmitError(tr.onboarding_error_generic)
        }
        // The token is single-use: whatever failed, the next attempt needs a fresh one.
        setCaptchaResetKey(k => k + 1)
      }
    })
  }

  async function _handleOAuthSubmit() {
    if (!draft.providerType || !draft.location) return
    startTransition(async () => {
      try {
        const result = await submitOnboarding({
          providerType: draft.providerType!,
          domainSlugs: draft.domainSlugs,
          specialtySlugs: draft.specialtySlugs,
          otherOfferText: draft.otherOfferText,
          location: draft.location!,
          contact: draft.contact,
          shopName: draft.shopName,
          credentials: { type: 'google' },
          catalogConsent: draft.catalogConsent === true,
          catalogConsentLang: lang,
          lang,
          signupSource: draft.signupSource ?? signupSourceParam,
        })
        if (photoFile) {
          try { await uploadOnboardingPhoto(photoFile) } catch { /* non-fatal */ }
        }
        clearDraft()
        trackCompleteRegistrationOnce(result.shop_id)
        router.push('/shop-admin/register/check-email')
      } catch (err) {
        const code = (err as { code?: string }).code
        if (code === 'SHOP_NAME_INVALID') {
          setStep(4)
          setSubmitError(tr.onboarding_step5_name_required_error)
        } else if (code === 'INVALID_URL') {
          setStep(3)
          setWebsiteError(tr.error_invalid_url)
        } else if (code === 'CATALOG_CONSENT_INVALID') {
          persistDraft({ catalogConsent: false })
          setStep(3)
          setConsentError(tr.catalog_consent_version_error)
        } else {
          setSubmitError(tr.onboarding_error_oauth_failed)
        }
      }
    })
  }

  function handleClose() {
    try { router.back() } catch { router.push('/shop-admin/login') }
  }

  if (showDraftBanner) {
    return (
      <div className="flex flex-col gap-6 p-6">
        <OnboardingDraftBanner
          tr={tr}
          ageMs={draftAge}
          onResume={handleResumeDraft}
          onDiscard={handleDiscardDraft}
        />
      </div>
    )
  }

  const progressLabel = tr.onboarding_progress
    .replace('{step}', String(step + 1))
    .replace('{total}', String(TOTAL_STEPS))

  return (
    <div className="flex flex-col gap-5" dir={rtl ? 'rtl' : 'ltr'}>
      <div className="flex flex-col gap-2 px-1">
        {/* Header row: back/close on step 0, progress label on the right */}
        <div className="flex items-center justify-between">
          {step === 0 ? (
            <button
              type="button"
              onClick={handleClose}
              aria-label={tr.onboarding_close}
              className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 transition-colors"
            >
              <span aria-hidden className="rtl:rotate-180">←</span>
              <span>{tr.onboarding_close}</span>
            </button>
          ) : (
            <span />
          )}
          <p className="text-xs text-gray-400">{progressLabel}</p>
        </div>
        <OnboardingProgress step={step + 1} total={TOTAL_STEPS} isRtl={rtl} />
      </div>

      <div className="px-1">
        {existingHint && (
          <OnboardingExistingShopHint
            tr={tShopAdminClaim(lang)}
            candidates={existingHint.candidates}
            onClaim={handleClaimExisting}
            onOther={handleOtherShop}
          />
        )}
        {!existingHint && step === 0 && (
          <StepProviderType
            tr={tr}
            selected={draft.providerType}
            onAutoSelect={handleStep1Next}
          />
        )}
        {!existingHint && step === 1 && draft.providerType && (
          <StepDomains
            tr={tr}
            lang={lang}
            providerType={draft.providerType}
            selectedDomainSlugs={draft.domainSlugs}
            selectedSpecialtySlugs={draft.specialtySlugs}
            selectedOtherOfferText={draft.otherOfferText ?? ''}
            onNext={handleStep2Next}
            onBack={() => setStep(0)}
          />
        )}
        {!existingHint && step === 2 && (
          <StepLocation
            tr={tr}
            initialLocation={draft.location}
            onNext={handleStep3Next}
            onBack={() => setStep(1)}
          />
        )}
        {!existingHint && step === 3 && (
          <StepContact
            tr={tr}
            lang={lang}
            initialContact={draft.contact}
            initialCatalogConsent={draft.catalogConsent}
            websiteError={websiteError}
            catalogConsentError={consentError}
            onNext={handleStep4Next}
            onBack={() => setStep(2)}
          />
        )}
        {!existingHint && step === 4 && (
          <StepPhoto
            tr={tr}
            initialFile={photoFile}
            initialShopName={draft.shopName}
            onNext={handleStep5Next}
            onBack={() => setStep(3)}
          />
        )}
        {!existingHint && step === 5 && (
          <StepCredentials
            tr={tr}
            emailTakenError={emailTakenError}
            submitError={submitError}
            passwordRejected={passwordRejected}
            emailRejected={emailRejected}
            isPending={isPending}
            captchaResetKey={captchaResetKey}
            onSubmit={handleFinalSubmit}
            onBack={() => setStep(4)}
          />
        )}
      </div>
    </div>
  )
}

// Kampagnen-Zuordnung bis zur Registrierung (pundo.cy/rockfm → for-shops → Onboarding).
// Spiegelt die Backend-Regel (OnboardingSubmitRequest.signup_source): klein, [a-z0-9_-], max. 32.
// Ungültiges wird verworfen, nie als Fehler gemeldet.

const SIGNUP_SOURCE_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/

/** Query-Parameter, mit dem die Landingpage die Quelle an den Onboarding-Assistenten gibt. */
export const SIGNUP_SOURCE_PARAM = 'src'

export function normalizeSignupSource(value: string | null | undefined): string | undefined {
  if (typeof value !== 'string') return undefined
  const v = value.trim().toLowerCase()
  return SIGNUP_SOURCE_RE.test(v) ? v : undefined
}

/** Ziel des Registrieren-Knopfs; mit Quelle direkt ins Onboarding (die /register-Weiterleitung verliert die Query). */
export function registerHref(utmSource: string | null | undefined): string {
  const src = normalizeSignupSource(utmSource)
  return src ? `/shop-admin/onboarding?${SIGNUP_SOURCE_PARAM}=${encodeURIComponent(src)}` : '/shop-admin/register'
}

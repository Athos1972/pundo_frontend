'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { MouseEvent, ReactNode } from 'react'
import { registerHref } from '@/lib/onboarding/signupSource'

/**
 * Registrieren-Knopf der Shop-Landingpage. Kam der Besuch über eine Kampagne
 * (utm_source, z. B. pundo.cy/rockfm), wird die Quelle beim Klick ins Onboarding
 * mitgegeben. Beim Klick statt beim Rendern gelesen: die Seite bleibt statisch/cachebar.
 */
export function RegisterCtaLink({ className, children }: { className: string; children: ReactNode }) {
  const router = useRouter()
  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    const href = registerHref(new URLSearchParams(window.location.search).get('utm_source'))
    if (href === '/shop-admin/register') return
    e.preventDefault()
    router.push(href)
  }
  return (
    <Link href="/shop-admin/register" className={className} onClick={onClick}>
      {children}
    </Link>
  )
}

import type { Metadata, Viewport } from 'next'
import { Geist_Mono, Manrope, Syne } from 'next/font/google'
import Link from 'next/link'
import ScrollToTopOnNavigate from '@/components/ScrollToTopOnNavigate'
import ClaimClickTracker from '@/components/ClaimClickTracker'
import NewsletterForm from '@/components/NewsletterForm'
import SocialIcons from '@/components/SocialIcons'
import CookieConsent from '@/components/CookieConsent'
import ToastProvider from '@/components/ToastProvider'
import { SiteCopyProvider } from '@/components/SiteCopy'
import CookieSettingsButton from '@/components/CookieSettingsButton'
import Logo from '@/components/Logo'
import { getSocialLinks, hasSpecialOffers, getCategories, getBonusArea, getSiteCopy } from '@/lib/api'
import { buildOrganizationSchema, buildWebSiteSchema, jsonLdScript, SHARE_IMAGES } from '@/lib/seo'
import { SITE_URL } from '@/lib/config'
import { COPY } from '@/constants/copy'
import NavDropdown from '@/components/NavDropdown'
import FooterNavGroup from '@/components/FooterNavGroup'
import MobileNav from '@/components/MobileNav'
import { resolveImageUrl } from '@/lib/images'
import { LEGAL_PAGES } from '@/constants/legalPages'
import type { SocialLink } from '@shared/types/socialLink'
import type { SiteChromeCopy, SiteChromeFooterKey } from '@shared/types/specialOffer'
import './globals.css'

const manrope = Manrope({ variable: '--font-manrope', subsets: ['latin'], weight: ['400', '500', '600', '700', '800'] })
// Syne, the display face of sites/sevenstarslots-redesign.html: 700 for the
// bonus figures, 800 for headings, numerals and the wordmark.
const syne = Syne({ variable: '--font-syne', subsets: ['latin'], weight: ['600', '700', '800'] })
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] })

/**
 * Subscribe capture: every entry point on this site — the newsletter form and,
 * where the site has one, the timed subscribe modal.
 *
 * The components, the /api/newsletter route and the backend double-opt-in flow
 * are never touched by this; it only decides whether they are rendered. That is
 * the point of a flag rather than deleted markup: turning capture off and back
 * on is one edit, and nothing has to be rebuilt from memory.
 */
const SUBSCRIBE_ENABLED = true

const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME ?? 'SevenStarSlots'

// Both strings live in COPY so this site's wording is defined in exactly one
// place — the same place the page-level titles and descriptions come from.
// The previous SITE_DESCRIPTION here was byte-identical to a sibling domain's,
// which made this site's default meta/og/twitter description duplicate content
// on every page that falls back to it.
const SITE_TITLE = `${SITE_NAME} — ${COPY.site.titleTail}`
const SITE_DESCRIPTION = `${SITE_NAME} ${COPY.site.description}`

export const metadata: Metadata = {
  // THE origin every relative canonical and og:url in the app resolves
  // against. `SITE_URL` is validated at module load (see lib/config), so the
  // old `|| 'https://…'` literal is gone: a second hardcoded host here is
  // exactly how the canonical and the sitemap drifted onto different hosts.
  metadataBase: new URL(SITE_URL),
  // Root default. Every page overrides it with its own path, so each URL
  // gets a SELF-referencing canonical rather than inheriting the homepage's.
  alternates: { canonical: '/' },
  title: {
    // Home & inner pages set their own; this is the SEO-friendly fallback title.
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  // Terms that describe what THIS site publishes. The generic set that was
  // here was shared with a sibling domain and described neither in particular.
  keywords: [...COPY.site.keywords, SITE_NAME],
  // Tab icon.
  //
  // This used to offer ONLY icon.svg. Browsers that do not take an SVG favicon
  // — Safari most visibly — then had nothing to fall back to, because
  // /favicon.ico 404'd, so they showed a placeholder or a stale cached icon
  // instead of this site's own mark. app/favicon.ico now holds 16/32/48 rasters
  // cut from that same artwork, and Next links it automatically from the file
  // convention, so it is deliberately NOT repeated here.
  //
  // `apple` DOES have to be listed: an explicit icons object suppresses the
  // apple-icon file convention, so app/apple-icon.tsx was generating a 180x180
  // PNG at /apple-icon that no page ever linked to.
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
    apple: [{ url: '/apple-icon', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    // Relative on purpose: Next resolves it against metadataBase, so og:url
    // and the canonical can never disagree about the host.
    url: '/',
    images: SHARE_IMAGES,
  },
  // The card TYPE only. A title and description here were inherited by every
  // page that does not set `twitter` itself — nearly all of them — so a shared
  // /casinos or /about went out on X under the HOME page's title. With these
  // tags absent, X reads the page's own og:title, og:description and og:image.
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true },
  manifest: '/manifest.webmanifest',
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  // Search-engine ownership verification, supplied per environment. Absent env
  // vars simply produce no tag, so nothing has to be committed to the repo.
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    yandex: process.env.NEXT_PUBLIC_YANDEX_VERIFICATION,
    other: {
      ...(process.env.NEXT_PUBLIC_BING_VERIFICATION
        ? { 'msvalidate.01': process.env.NEXT_PUBLIC_BING_VERIFICATION }
        : {}),
      ...(process.env.NEXT_PUBLIC_PINTEREST_VERIFICATION
        ? { 'p:domain_verify': process.env.NEXT_PUBLIC_PINTEREST_VERIFICATION }
        : {}),
    },
  },
}

/**
 * Viewport + theme colour.
 *
 * Next 14 moved these out of `metadata` into their own export; leaving
 * themeColor in `metadata` is silently ignored, which is why the sites had no
 * theme-color at all. `viewport-fit=cover` is deliberately omitted — nothing
 * here draws into the notch area.
 */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0f2a27',
}

const NAV_LINKS = [
  { href: '/casinos', label: COPY.nav.casinos },
  { href: '/special-offers', label: COPY.nav.specialOffers },
  { href: '/categories', label: COPY.nav.categories },
]

/*
 * Which admin field renames which menu item. Declared beside NAV_LINKS so the
 * two cannot drift: a link added above with no entry here simply keeps its
 * own label, which is the right failure.
 */
const NAV_COPY_KEYS: Record<string, 'nav_casinos' | 'nav_offers' | 'nav_categories'> = {
  '/casinos': 'nav_casinos',
  '/special-offers': 'nav_offers',
  '/categories': 'nav_categories',
}

/** A header link — the mockup's `nav.main a`: a soft panel on hover. */
const NAV_LINK = 'flex min-h-11 items-center whitespace-nowrap rounded-[10px] px-3.5 py-2 text-[15px] font-semibold text-ink transition-colors hover:bg-surface'

const FOOTER_LINK = 'inline-flex min-h-11 min-w-11 items-center text-sm text-night-ink transition-colors hover:text-ink'

const FOOTER_HEAD = 'text-[11px] font-bold uppercase tracking-[0.18em] text-brand'

// The 11 legal pages split into the footer's three columns, as in the mockup.
// Every page in LEGAL_PAGES lands in exactly one of them.
const FOOTER_EXPLORE = ['about', 'contact']
const FOOTER_LEGAL = ['privacy-policy', 'terms', 'cookie-policy', 'disclaimer']
const FOOTER_POLICIES = ['responsible-gambling', 'affiliate-disclosure', 'editorial-policy', 'aml-policy', 'kyc-policy']

/**
 * Which admin field renames which footer link, keyed by the page's slug.
 *
 * The LABEL only. The slug stays whatever legalPages.ts says, so renaming a
 * link in the admin can never change its URL or break an existing link, and a
 * page with no entry here simply keeps the label the site ships.
 */
const FOOTER_LINK_COPY: Record<string, SiteChromeFooterKey> = {
  about: 'footer_link_about',
  contact: 'footer_link_contact',
  'privacy-policy': 'footer_link_privacy_policy',
  terms: 'footer_link_terms',
  'cookie-policy': 'footer_link_cookie_policy',
  disclaimer: 'footer_link_disclaimer',
  'responsible-gambling': 'footer_link_responsible_gambling',
  'affiliate-disclosure': 'footer_link_affiliate_disclosure',
  'aml-policy': 'footer_link_aml_policy',
  'kyc-policy': 'footer_link_kyc_policy',
  'editorial-policy': 'footer_link_editorial_policy',
}

function footerPages(slugs: string[], copy: SiteChromeCopy) {
  return LEGAL_PAGES
    .filter(({ slug }) => slugs.includes(slug))
    .map(({ slug, label }) => {
      const key = FOOTER_LINK_COPY[slug]
      return { slug, label: (key !== undefined ? copy[key] : undefined) ?? label }
    })
}

/** The header dropdown panel, in this site's own palette. */
const NAV_PANEL = {
  panelClassName: 'bg-paper ring-1 ring-line',
  itemClassName: 'text-ink-soft hover:bg-brand/10 hover:text-brand',
  allItemClassName: 'text-ink hover:bg-brand/10 hover:text-brand',
  arrowClassName: 'text-brand',
}

/** The phone menu (below `md`), in this site's own palette. */
const NAV_MOBILE = {
  triggerClassName: 'text-ink hover:bg-surface hover:text-brand',
  panelClassName: 'bg-paper border-line',
  rowClassName: 'text-ink hover:bg-brand/10 hover:text-brand',
  rowExpandedClassName: 'bg-brand/10 text-brand',
  allClassName: 'text-ink hover:bg-brand/10 hover:text-brand',
  childClassName: 'text-ink-soft hover:bg-brand/10 hover:text-brand',
  guideClassName: 'border-line',
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  /*
   * ── Five reads, one wait ────────────────────────────────────────────────
   *
   * This layout needs the admin's wording, the social links, whether the site
   * has a visible offer, the category menu and the bonus menu. NONE of them
   * needs another's answer, and they used to be awaited one after the next —
   * so every page of the site paid five API latencies in a row before React
   * could render a single element. Started together they cost one.
   *
   * Nothing else moved. Every statement below still awaits its own read, in
   * the same place, with the same fallback, so a read that fails still fails
   * exactly where it did before and still means exactly what it meant; only
   * the waiting overlaps.
   *
   * The `allSettled` is what makes that safe rather than clever. It attaches a
   * handler to all five the moment they start, so a rejection arriving while
   * the others are still in flight is never reported as an unhandled one. It
   * swallows nothing: a promise can carry many handlers, and the statements
   * below are still the code that decides what a failure means.
   */
  const siteCopyRead = getSiteCopy()
  const socialLinksRead = getSocialLinks()
  const specialOffersRead = hasSpecialOffers()
  const categoriesRead = getCategories()
  const bonusAreaRead = getBonusArea()

  void Promise.allSettled([siteCopyRead, socialLinksRead, specialOffersRead, categoriesRead, bonusAreaRead])

  /*
   * The admin's wording for the header, newsletter bar and footer.
   *
   * Only keys somebody overrode are present, so every read below is
   * `siteCopy.x ?? <this site's own string>` and an untouched site — or an
   * unreachable API, which returns the same `{}` — renders exactly as it
   * always did. See getSiteCopy(), which never throws.
   */
  const siteCopy = await siteCopyRead
  /*
   * Widened to `string` deliberately.
   *
   * COPY is `as const`, so this would otherwise carry the LITERAL type of
   * whatever address is written in copy.ts — and TypeScript then rejects
   * `!== ''` as a comparison that can never be true. The check is not
   * pointless: a freshly cloned site ships with this blank, and the footer has
   * to omit the whole <address> element rather than print an empty one.
   */
  const postalAddress: string = siteCopy.footer_postal_address ?? COPY.footer.postalAddress

  let socialLinks: SocialLink[] = []
  try {
    socialLinks = (await socialLinksRead).data
  } catch {
    socialLinks = []
  }

  // "Special Offers" only earns its slot in the nav when this site actually has
  // a visible offer to show; with none, the link would lead to an empty page,
  // so both the header and the footer drop it.
  const showSpecialOffers = await specialOffersRead
  /*
   * The menu, keyed by DESTINATION rather than by its words.
   *
   * `nav_offers` reads "Bonuses" here and "Special Offers" on winpalack,
   * because the pages behind them are not quite the same thing — so matching
   * on the label would stop working the day somebody edits copy.ts. Matching
   * on /special-offers cannot.
   */
  const navLinks = NAV_LINKS
    .filter(({ href }) => href !== '/special-offers' || showSpecialOffers)
    .map(({ href, label }) => ({ href, label: siteCopy[NAV_COPY_KEYS[href]] ?? label }))

  // Children for the Casinos and Bonuses entries, header and footer
  // alike. Each carries the icon its chip shows, resolved here on the server so
  // the client menus never need the storage URL. A failed fetch yields no
  // items, and the entry then stays the plain link it always was.
  const categoryMenuItems = await categoriesRead
    .then((res) => res.data.map((c) => ({ slug: c.slug, name: c.name, icon: resolveImageUrl(c.logo_path) })))
    .catch(() => [])
  // Bonus types with at least one visible offer on this site (the API drops
  // empty ones). getBonusArea already falls back to [] on failure.
  const bonusMenuItems = (await bonusAreaRead).map((section) => ({
    slug: section.slug,
    name: section.name,
    icon: resolveImageUrl(section.icon_path),
  }))

  // Site-wide structured data, rendered once here so every page carries it.
  // Next.js manages the document <head> (manual <head> tags in a root layout are
  // discouraged), so per the framework's JSON-LD guide the <script> is rendered
  // in the layout body — crawlers read JSON-LD from anywhere in the document.
  // The `<` escaping keeps the payload XSS-safe.
  //
  // Two nodes, cross-referenced by @id: the publisher (Organization) and the
  // site (WebSite). socialLinks is already fetched above for the footer, so
  // `sameAs` costs no extra request.
  const siteGraph = [buildOrganizationSchema(socialLinks), buildWebSiteSchema()]

  return (
    <html lang="en" className={`${manrope.variable} ${syne.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-cream text-ink">
        {/* Opens every page at its top — see the component. */}
        <ScrollToTopOnNavigate />
        {/* Records a Claim press on a CARD, on every page. Renders nothing and
            prevents nothing; the offer page's own button is handled by
            OfferVisitTracker, and the two own disjoint sets of links. */}
        <ClaimClickTracker />
        <SiteCopyProvider copy={siteCopy}>
        <ToastProvider>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdScript(siteGraph),
          }}
        />
        {/* Header — the mockup's `header.top`: translucent night green over
            the page, blurred, with a hairline underneath. */}
        <header className="sticky top-0 z-40 border-b border-line bg-cream/90 backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-3">
            <Logo tagline={siteCopy.logo_tagline} />
            <nav aria-label="Main navigation" className="hidden md:block">
              <ul className="flex items-center gap-0.5" role="list">
                {navLinks.map(({ href, label }) =>
                  href === '/casinos' && categoryMenuItems.length > 0 ? (
                    <NavDropdown key={href} label={label} href={href} allLabel={(siteCopy.nav_all_casinos ?? COPY.nav.allCasinos)} itemBasePath="/categories" items={categoryMenuItems} triggerClassName={NAV_LINK} {...NAV_PANEL} />
                  ) : href === '/special-offers' && bonusMenuItems.length > 0 ? (
                    <NavDropdown key={href} label={label} href={href} allLabel={(siteCopy.nav_all_offers ?? COPY.nav.allOffers)} itemBasePath="/bonuses" items={bonusMenuItems} triggerClassName={NAV_LINK} {...NAV_PANEL} />
                  ) : (
                    <li key={href}>
                      <Link href={href} className={NAV_LINK}>
                        {label}
                      </Link>
                    </li>
                  ),
                )}
              </ul>
            </nav>
            {/* Below md the strip above is hidden and this menu replaces it. */}
            <MobileNav
              links={navLinks}
              groups={{
                '/casinos': { allLabel: (siteCopy.nav_all_casinos ?? COPY.nav.allCasinos), items: categoryMenuItems, itemBasePath: '/categories' },
                '/special-offers': { allLabel: (siteCopy.nav_all_offers ?? COPY.nav.allOffers), items: bonusMenuItems, itemBasePath: '/bonuses' },
              }}
              theme={NAV_MOBILE}
            />
          </div>
        </header>

        {/* Newsletter strip — rendered while SUBSCRIBE_ENABLED is true. */}
        {SUBSCRIBE_ENABLED && (
          <section className="border-b border-line" aria-label="Newsletter">
            <div className="mx-auto max-w-[1200px] px-4 py-3.5">
              <NewsletterForm />
            </div>
          </section>
        )}

        <div className="flex-1">{children}</div>

        {/* Footer — the mockup's `footer.ft`: the brand and its line, then
            Explore / Legal / Policies, the 18+ panel, and the legal bar. */}
        <footer className="sky mt-10 border-t border-line bg-night">
          <div className="mx-auto max-w-[1200px] px-4 pb-7 pt-14">
            <div className="flex flex-wrap justify-between gap-10">
              <div className="max-w-[360px] flex-[1_1_260px]">
                {/* The Logo component itself, so the mark and wordmark here can
                    never drift from the header's. */}
                <Logo tagline={siteCopy.logo_tagline} onDark />
                <p className="mt-3.5 text-sm text-night-ink">{(siteCopy.footer_tagline ?? COPY.footer.tagline)}</p>
                {socialLinks.length > 0 && (
                  <div className="mt-5">
                    <p className={`${FOOTER_HEAD} mb-2.5`}>{siteCopy.footer_follow_us ?? 'Follow us'}</p>
                    <SocialIcons links={socialLinks} onDark />
                  </div>
                )}
              </div>

              <div className="grid flex-[2_1_480px] grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-6">
                <div>
                  <p className={FOOTER_HEAD}>{siteCopy.footer_explore_heading ?? 'Explore'}</p>
                  <ul className="mt-2.5 flex flex-col">
                    {navLinks.map(({ href, label }) =>
                      href === '/casinos' && categoryMenuItems.length > 0 ? (
                        <FooterNavGroup key={href} label={label} href={href} allLabel={(siteCopy.nav_all_casinos ?? COPY.nav.allCasinos)} itemBasePath="/categories" items={categoryMenuItems} linkClassName={FOOTER_LINK} guideClassName="border-night-line" />
                      ) : href === '/special-offers' && bonusMenuItems.length > 0 ? (
                        <FooterNavGroup key={href} label={label} href={href} allLabel={(siteCopy.nav_all_offers ?? COPY.nav.allOffers)} itemBasePath="/bonuses" items={bonusMenuItems} linkClassName={FOOTER_LINK} guideClassName="border-night-line" />
                      ) : (
                        <li key={href}>
                          <Link href={href} className={FOOTER_LINK}>{label}</Link>
                        </li>
                      ),
                    )}
                    {footerPages(FOOTER_EXPLORE, siteCopy).map(({ slug, label }) => (
                      <li key={slug}><Link href={`/${slug}`} className={FOOTER_LINK}>{label}</Link></li>
                    ))}
                  </ul>
                </div>
                <nav aria-label="Legal">
                  <p className={FOOTER_HEAD}>{siteCopy.footer_legal_heading ?? 'Legal'}</p>
                  <ul className="mt-2.5 flex flex-col">
                    {footerPages(FOOTER_LEGAL, siteCopy).map(({ slug, label }) => (
                      <li key={slug}><Link href={`/${slug}`} className={FOOTER_LINK}>{label}</Link></li>
                    ))}
                    <li>
                      <CookieSettingsButton className={FOOTER_LINK} />
                    </li>
                  </ul>
                </nav>
                <nav aria-label="Policies">
                  <p className={FOOTER_HEAD}>{siteCopy.footer_policies_heading ?? 'Policies'}</p>
                  <ul className="mt-2.5 flex flex-col">
                    {footerPages(FOOTER_POLICIES, siteCopy).map(({ slug, label }) => (
                      <li key={slug}><Link href={`/${slug}`} className={FOOTER_LINK}>{label}</Link></li>
                    ))}
                  </ul>
                </nav>
              </div>
            </div>

            {/* The 18+ panel. Not `aria-hidden`: the sentence beside it never
                says the age, so a screen reader needs the "18+" too. */}
            <div className="mt-10 flex flex-wrap items-center gap-4 rounded-2xl border border-line px-5 py-[18px]">
              <span className="shrink-0 font-display text-xl font-extrabold text-brand">{siteCopy.footer_age_badge ?? '18+'}</span>
              <p className="min-w-0 flex-[1_1_300px] text-sm text-night-ink">
                <b className="text-ink">{siteCopy.footer_responsibly_lead ?? 'Gamble responsibly.'}</b> {(siteCopy.footer_disclaimer ?? COPY.footer.disclaimer)}
              </p>
            </div>

            <div className="mt-[22px] flex flex-wrap justify-between gap-3 text-[13px] text-night-muted">
              <p>{(siteCopy.footer_copyright ?? '© {year} {site}. All rights reserved.')
                .replace('{year}', String(new Date().getFullYear()))
                .replace('{site}', SITE_NAME)}</p>
              {/* Rendered only when an address exists: a freshly cloned site
                  ships with this blank, and an empty <address> is worse than
                  none. `not-italic` is load-bearing — Preflight does not reset
                  the tag's italic default. */}
              {postalAddress !== '' && <address className="not-italic">{postalAddress}</address>}
            </div>
          </div>
        </footer>

        <CookieConsent />
        </ToastProvider>
        </SiteCopyProvider>
      </body>
    </html>
  )
}

## Context

`/` is the flats list, `src/routes/_authed/index.tsx`, under the pathless layout `src/routes/_authed.tsx`. The layout's `beforeLoad` reads the session with `getSignedInUser()` and redirects a visitor to `/sign-in`; for a signed-in user it reloads after a language reset, sends a user without a name to `/welcome` and one who hasn't accepted the terms to `/accept-terms`, and its component puts `SideNav` beside the page. The public pages today are `/sign-in`, `/privacy`, `/terms` and the server route `/offline`.

The installed app's `start_url` is `/`, and so are the navigation's first item, the target after sign-in (`SignInPage` loads `/`), the not-found page's home link and the offline page's retry. `www.kotivalo.app` redirects (301) to `kotivalo.app` at Cloudflare, so the app sees one origin in production. The zone serves a Cloudflare-managed `robots.txt` (content signals, no rules); the app serves none and no sitemap.

## Goals / Non-Goals

**Goals:**
- A visitor and a search engine get a front page at `/`; a signed-in user gets the flats list there, with no flash and no change to links, bookmarks or the installed app.
- The front page is indexable with sound metadata; the signed-in pages and the sign-in page are not.

**Non-Goals:**
- Language-specific URLs and `hreflang` alternates.
- A price on the front page: €4.90 a month or €49 a year is decided (#89), and goes on the page once Plus can be bought (#185).
- Tax articles or other content pages; Search Console, Bing Webmaster Tools and `dev.kotivalo.app`'s `noindex` (done by hand after the deploy, #266 "Afterwards").
- Changing the installed app's `start_url` (#266: one tap from the front page is enough).

## Decisions

### 1. One root route that branches on the session

`src/routes/_authed/index.tsx` becomes `src/routes/index.tsx`, outside the `_authed` layout. Its `beforeLoad` reads the session once: with no user it returns `{ user: null }`; with one it runs the same checks as `_authed.tsx`. Its loader loads the flats list's data only for a signed-in user (`context.user`), and its component renders the front page or the flats list inside the signed-in frame.

To keep one copy of the rules, `_authed.tsx`'s checks move to a function both routes call, `signedInContext(user, location)` in `features/authentication/` (it throws the same redirects and returns `{ user }`), and the layout's component to `components/SignedInFrame.tsx` (the colour scheme effect and `SideNav`, left out on `/welcome` and `/accept-terms`). `_authed.tsx` becomes: no user → redirect to `/sign-in`; otherwise `signedInContext()`.

Alternatives:
- *The front page at its own address (`/esittely`) and `/` unchanged:* search engines would still index `kotivalo.app` as a sign-in redirect, which is what this change fixes.
- *Keep `/` under `_authed` and let the layout pass visitors through:* every signed-in page's context would get a nullable user.
- *Decide in the browser:* the front page would flash for signed-in users and search engines might get an empty shell.

### 2. The language of the indexed page

The front page uses the language resolution before sign-in, unchanged. A crawler without the cookie or a browser language gets Finnish, which is the primary audience. The app keeps the language out of the URL, so there are no `hreflang` alternates; Swedish and English visitors still get their language from the browser. If Swedish or English search traffic turns out to matter, language paths (`/sv/`, `/en/`) can come later for the front page alone.

### 3. `noindex` by default

`__root.tsx`'s head gets `<meta name="robots" content="noindex">`, and the three indexable pages override it (`index, follow`) in their own `head`: the front page only when it renders the front page, `/privacy` and `/terms` always. The router keeps one meta tag per name with the deepest match winning; a test checks the rendered head of each case, so a change in that behaviour shows. Defaulting to `noindex` means a new page is never indexed by accident.

Alternative: `Disallow` the signed-in paths in `robots.txt`. A disallowed URL can still be indexed from links without its content, and the list would have to follow every new route.

### 4. `robots.txt` and `sitemap.xml` from the app

Server routes like `/offline`: `src/routes/robots[.]txt.ts` and `src/routes/sitemap[.]xml.ts`, built by pure functions `robotsTxt(origin)` and `sitemapXml(origin)` (unit tested) from the request's origin, so local development and tests get their own addresses. No session, no logging. The canonical URL and `og:url` use the request's origin the same way (an isomorphic helper: the request on the server, `location.origin` in the browser).

Cloudflare's managed `robots.txt` adds its content-signal comments in front of the origin's file when the origin serves one; check the deployed file once after the deploy.

### 5. The Open Graph image

`public/og-image.png`, 1200 × 630, the logo mark and the name on the hero colour, drawn by `scripts/generate-icons.ts` with the other generated images and committed. No tagline, so one image serves every language.

### 6. The front page's message

From a look at the competitors' own pages on 2026-12-18 (Vuokrakulut / Rentfolio, Vuokrio; marketing pages only, the apps not tried): they lead with the tax return (Vuokrakulut sends figures to MyTax) or with replacing Excel (Vuokrio: bank statement import, contracts, index increases). None states co-ownership beyond an ownership percentage, form 7H by name, reminders or Swedish. The page therefore leads with what is hard to copy:

- **Main message:** the flat's figures ready for the tax return, also when the flat is owned together (the common case is a couple's 50/50 flat): one shared view, each owner's own form 7H figures, shares that change mid-year handled. The heading names the benefit every landlord wants and the co-ownership in the same line, so a sole owner doesn't feel on the wrong page (chosen 2026-12-18 over a heading about co-ownership alone).
- **Supporting messages:** reminders framed as the law's deadlines (the deposit return, notice periods) and late rent with a one-tap payment, not as "reminders" in general, and marked as Plus; change notifications between co-owners, which tie back to the main message; Finnish, Swedish and English.
- **Tone:** confident, a little proud of what Kotivalo does well, but every claim one the app backs today and the guide can show: "each owner's own form 7H figures, checked against the Tax Administration's guidance" rather than "the best" or "the only". Marketing claims must be true and verifiable (Consumer Protection Act, chapter 2).
- **Coming features:** a short _Tulossa_ list near the end, without dates, only of what has issues behind it: the tenant view (#143, #205–#214) and the new tenant form from the lease (#134). Named by their benefit, not as "AI": the word promises nothing concrete and raises the question of where the data goes before the privacy side (#131) is settled. A line comes off when it ships or is dropped.
- Not on the page: comparisons with named competitors.

### 7. The front page's content

A feature folder `src/features/front-page/` with `FrontPage.tsx`: a header like the sign-in page's (logo, tagline, `LanguageMenu`), then the main message as the page's heading with the sign-in button right under it, large and wholly in view on a phone, so the button follows the message instead of competing with the language menu at the top, then the sections of the spec (decision 6), the screenshots from `public/screenshots/` (`loading="lazy"`, width and height set), and `LegalLinks`. Copy in `front_page_*` messages, written in Finnish first with the term bank's words and translated with the `translate` skill. The guide links use `guideUrl()` and the Plus page path the guide uses. No server function: the page needs nothing but messages.

## Risks / Trade-offs

- [Visitors who bookmarked `/` while signed out, or the e2e tests, expect `/sign-in`] → The front page's first element is the sign-in button; the e2e tests that relied on the redirect open a signed-in page instead (listed in tasks).
- [Every request for `/` still reads the session in D1] → The same single read the redirect needs today; no extra queries for visitors.
- [Search engines keep the old sign-in result for a while] → `noindex` on `/sign-in` and the sitemap move the index over in the following weeks; Search Console shows it.
- [Screenshots show Finnish demo data to Swedish and English visitors] → Accepted for now; their alternative texts are translated.
- [A refactor of the signed-in checks touches every signed-in page] → The first commit moves the code without changing behaviour (a signed-out `/` still redirects) and runs the existing tests.

## Migration Plan

No database change. Deploy as usual; a rollback returns the redirect. After the deploy: check `https://kotivalo.app/robots.txt` and `/sitemap.xml`, then register the site in Google Search Console and Bing Webmaster Tools with DNS verification and submit the sitemap (#266).

## Open Questions

- None blocking. Language paths for the front page (decision 2) are left for later.
